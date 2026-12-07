// server/modules/bank/services/bankFiles.service.ts
//
// A bank's optional signature + stamp images, stored on ImageKit.
import { imagekitService } from "../../../shared/imagekit/imagekit.service";
import type { UploadedFile } from "../../../shared/imagekit/imagekit.service";
import { bankErrors } from "../errors/bank.errors";
import type { BankFiles } from "../types/bank.types";

/** The User columns that hold the uploaded images. */
export interface BankFileColumns {
  signatureUrl?: string;
  signatureFileId?: string;
  stampUrl?: string;
  stampFileId?: string;
}

class BankFilesService {
  /**
   * Uploads whichever images were sent and returns the columns to store on
   * the bank row. If any upload fails, the ones that already succeeded are
   * removed again so nothing is left behind on ImageKit.
   */
  async upload(
    bankId: string,
    files: BankFiles | undefined,
    requestId?: string,
  ): Promise<BankFileColumns> {
    const columns: BankFileColumns = {};
    if (!files?.signature && !files?.stamp) return columns;

    try {
      if (files.signature) {
        const result = await this.uploadOne(
          files.signature,
          `/banks/${bankId}/signature`,
          requestId,
        );
        columns.signatureUrl = result.url;
        columns.signatureFileId = result.fileId;
      }
      if (files.stamp) {
        const result = await this.uploadOne(
          files.stamp,
          `/banks/${bankId}/stamp`,
          requestId,
        );
        columns.stampUrl = result.url;
        columns.stampFileId = result.fileId;
      }
      return columns;
    } catch (error) {
      await this.deleteMany(
        [columns.signatureFileId, columns.stampFileId],
        requestId,
      );
      throw error;
    }
  }

  /** Best-effort delete of stored images (ignores empty ids). */
  async deleteMany(
    fileIds: Array<string | null | undefined>,
    requestId?: string,
  ): Promise<void> {
    for (const fileId of fileIds) {
      if (fileId) await imagekitService.deleteFile(fileId, requestId);
    }
  }

  private async uploadOne(
    file: UploadedFile,
    folder: string,
    requestId?: string,
  ) {
    try {
      return await imagekitService.uploadFile(file, folder, requestId);
    } catch (error) {
      if ((error as Error).message?.startsWith("IMAGEKIT_UPLOAD_FAILED")) {
        throw bankErrors.uploadFailed();
      }
      throw error;
    }
  }
}

export const bankFilesService = new BankFilesService();