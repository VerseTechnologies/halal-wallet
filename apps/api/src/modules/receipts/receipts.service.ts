/**
 * ReceiptsService — file upload + OCR + apply-as-transaction.
 *
 * v1 keeps it simple: OCR runs synchronously inside the upload request. If it
 * exceeds ~30s OVH will time out; for the demo dataset that's plenty.
 */
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ReceiptOcrResult } from '@zubbi/types';
import { ReceiptOcr } from '@zubbi/ai';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RECEIPT_OCR } from '../ai/ai.module';
import { StorageService } from '../storage/storage.service';
import { TransactionsService } from '../transactions/transactions.service';

const ACCEPTED_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
]);

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

@Injectable()
export class ReceiptsService {
  private readonly logger = new Logger(ReceiptsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(RECEIPT_OCR) private readonly ocr: ReceiptOcr,
    private readonly storage: StorageService,
    private readonly txs: TransactionsService,
  ) {}

  async upload(
    userId: string,
    file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
  ) {
    if (!file?.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Empty upload');
    }
    if (!ACCEPTED_MIMES.has(file.mimetype)) {
      throw new BadRequestException(`Unsupported mime type: ${file.mimetype}`);
    }
    if (file.buffer.length > MAX_BYTES) {
      throw new BadRequestException('File too large (max 10MB)');
    }

    const stored = await this.storage.put({
      userId,
      buffer: file.buffer,
      mimeType: file.mimetype,
      originalFilename: file.originalname,
    });

    const receipt = await this.prisma.receipt.create({
      data: {
        userId,
        storagePath: stored.relativePath,
        publicUrl: stored.publicUrl,
        mimeType: stored.mimeType,
        sizeBytes: stored.sizeBytes,
        ocrStatus: 'processing',
      },
    });

    // Run OCR sync. Outcome is persisted regardless of success. After the
    // update we re-fetch the fresh row so the response reflects the actual
    // persisted state (the previous `{ ...receipt, ocrStatus: 'done' }`
    // pattern leaked stale `ocrStatus: 'processing'` fields on race-y reads).
    try {
      const profile = await this.prisma.profile.findUnique({
        where: { userId },
        select: { locale: true },
      });
      const locale = (profile?.locale as 'en' | 'fr' | 'ar' | undefined) ?? 'fr';
      const imageBase64 = file.buffer.toString('base64');
      const ocrResult = await this.ocr.extract({
        imageBase64,
        mimeType: stored.mimeType,
        locale,
      });
      await this.prisma.receipt.update({
        where: { id: receipt.id },
        data: {
          ocrStatus: 'done',
          ocrJson: ocrResult as unknown as Prisma.InputJsonValue,
        },
      });
      const fresh = await this.prisma.receipt.findUnique({ where: { id: receipt.id } });
      return { ...(fresh ?? receipt), ocr: ocrResult, ocrError: fresh?.ocrError ?? null };
    } catch (err) {
      this.logger.warn(`OCR failed for receipt ${receipt.id}: ${(err as Error).message}`);
      await this.prisma.receipt.update({
        where: { id: receipt.id },
        data: { ocrStatus: 'failed', ocrError: (err as Error).message },
      });
      const fresh = await this.prisma.receipt.findUnique({ where: { id: receipt.id } });
      return { ...(fresh ?? receipt), ocr: null };
    }
  }

  async getById(userId: string, id: string) {
    const r = await this.prisma.receipt.findUnique({ where: { id } });
    if (!r) throw new NotFoundException('Receipt not found');
    if (r.userId !== userId) throw new ForbiddenException();
    return r;
  }

  async applyAsTransaction(
    userId: string,
    receiptId: string,
    overrides: { accountId?: string },
  ) {
    const receipt = await this.getById(userId, receiptId);
    if (!receipt.ocrJson) {
      throw new BadRequestException('Receipt has no OCR data');
    }
    const ocr = receipt.ocrJson as unknown as ReceiptOcrResult;
    if (!ocr.merchant || !ocr.totalMillimes) {
      throw new BadRequestException('Receipt OCR data is incomplete');
    }
    // We pass the `receiptId` down to `txs.create`; that service reads the
    // receipt's OCR line items from the DB and feeds them to the halal
    // classifier so e.g. a Heineken on a Carrefour receipt resolves to haram
    // instead of being short-circuited by the merchant allowlist.
    return this.txs.create(userId, {
      accountId: overrides.accountId ?? null,
      date: ocr.date ?? new Date().toISOString(),
      merchant: ocr.merchant,
      description: '',
      amountMillimes: ocr.totalMillimes,
      type: 'spend',
      category: ocr.category ?? 'other',
      source: 'ocr',
      receiptId: receipt.id,
    });
  }
}
