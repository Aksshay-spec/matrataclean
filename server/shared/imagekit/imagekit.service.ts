// server/shared/imagekit/imagekit.service.ts
import { imagekit } from "./imagekit.provider";
import { logger } from "../logger/logger";
import { DONOR_EVENTS } from "../logger/events/donor.events";

export interface UploadedFile {
  fieldname: string;
  originalname: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

export interface ImageKitUploadResult {
  url: string;
  fileId: string;
  name: string;
}

class ImageKitService {
  /**
   * Deletes a single file from ImageKit by its fileId. Used before a
   * re-upload replaces a previously stored file, so re-uploading never
   * leaves the old copy behind taking up space. Best-effort: a failure
   * here (e.g. the file was already removed) is logged but never thrown,
   * so it can't block the new upload that follows it.
   */
  async deleteFile(fileId: string, requestId?: string): Promise<void> {
    try {
      await imagekit.deleteFile(fileId);
      await logger.logSuccess({
        module: "IMAGEKIT",
        event: DONOR_EVENTS.UPLOAD_DOCUMENT,
        message: "Previous file deleted from ImageKit before re-upload",
        requestId,
        metadata: { fileId },
      });
    } catch (error: any) {
      await logger.logFailed({
        module: "IMAGEKIT",
        event: DONOR_EVENTS.UPLOAD_DOCUMENT_FAILED,
        message: `Failed to delete previous ImageKit file (continuing with upload): ${error.message}`,
        requestId,
        metadata: { fileId, error: error.message },
      });
    }
  }

  /**
   * Upload a single file buffer to ImageKit
   */
  async uploadFile(
    file: UploadedFile,
    folder: string,
    requestId?: string,
  ): Promise<ImageKitUploadResult> {
    try {
      const base64 = file.buffer.toString("base64");

      const result = await imagekit.upload({
        file: base64,
        fileName: `${Date.now()}_${file.originalname}`,
        folder,
        useUniqueFileName: true,
      });

      await logger.logSuccess({
        module: "IMAGEKIT",
        event: DONOR_EVENTS.UPLOAD_DOCUMENT,
        message: "File uploaded to ImageKit successfully",
        requestId,
        metadata: {
          fileId: result.fileId,
          url: result.url,
          name: result.name,
          folder,
          size: file.size,
          mimeType: file.mimetype,
        },
      });

      return {
        url: result.url,
        fileId: result.fileId,
        name: result.name,
      };
    } catch (error: any) {
      await logger.logFailed({
        module: "IMAGEKIT",
        event: DONOR_EVENTS.UPLOAD_DOCUMENT_FAILED,
        message: `Failed to upload file to ImageKit: ${error.message}`,
        requestId,
        metadata: {
          originalName: file.originalname,
          folder,
          error: error.message,
        },
      });

      throw new Error(`IMAGEKIT_UPLOAD_FAILED: ${error.message}`);
    }
  }

  /**
   * Upload multiple files to ImageKit and return comma-separated URLs
   */
  async uploadMultipleFiles(
    files: UploadedFile[],
    folder: string,
    requestId?: string,
  ): Promise<string> {
    const uploadPromises = files.map((file) =>
      this.uploadFile(file, folder, requestId),
    );

    const results = await Promise.all(uploadPromises);

    const urls = results.map((r) => r.url).join(",");

    await logger.logSuccess({
      module: "IMAGEKIT",
      event: DONOR_EVENTS.UPLOAD_DOCUMENTS_BATCH,
      message: `${files.length} file(s) uploaded to ImageKit successfully`,
      requestId,
      metadata: {
        count: files.length,
        folder,
        urls,
      },
    });

    return urls;
  }
}

export const imagekitService = new ImageKitService();