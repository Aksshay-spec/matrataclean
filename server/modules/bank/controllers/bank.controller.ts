// server/modules/bank/controllers/bank.controller.ts
import type { Request, Response } from "express";
import { bankErrors } from "../errors/bank.errors";
import { bankService } from "../services/bank.service";
import { createBankSchema, updateBankSchema } from "../validators/bank.validator";
import { extractBankFiles } from "../utils/extractBankFiles";
import { queryString, routeParam } from "../utils/requestParams";

/**
 * Thin HTTP layer: validate the request, call the service, send the response.
 *
 * There is no try/catch on purpose. Express 5 forwards anything thrown
 * (validation errors, `bankErrors.*`, unexpected errors) to the global
 * `errorHandler`, which builds the error response.
 */
class BankController {
  async createBank(req: Request, res: Response) {
    const payload = createBankSchema.parse(req.body);
    const files = extractBankFiles(req);

    // req.user is the decoded JWT -> { userId, role }
    const bank = await bankService.createBank(
      payload,
      req.requestId,
      req.user?.userId,
      files,
    );

    return res.status(201).json({
      success: true,
      message: "Bank added successfully.",
      data: bank,
    });
  }

  async checkContactExists(req: Request, res: Response) {
    const exists = await bankService.checkContactExists(
      queryString(req.query.email),
      queryString(req.query.phoneNumber),
      queryString(req.query.excludeId),
    );

    return res.status(200).json({ success: true, data: { exists } });
  }

  async getAllBanks(_req: Request, res: Response) {
    const banks = await bankService.getAllBanks();

    return res
      .status(200)
      .json({ success: true, count: banks.length, data: banks });
  }

  async getBankById(req: Request, res: Response) {
    const bank = await bankService.getBankById(routeParam(req.params.id));
    if (!bank) throw bankErrors.bankNotFound();

    return res.status(200).json({ success: true, data: bank });
  }

  async updateBank(req: Request, res: Response) {
    const payload = updateBankSchema.parse(req.body);
    const files = extractBankFiles(req);

    const bank = await bankService.updateBank(
      routeParam(req.params.id),
      payload,
      req.requestId,
      files,
    );

    return res.status(200).json({
      success: true,
      message: "Bank updated successfully.",
      data: bank,
    });
  }

  async deleteBank(req: Request, res: Response) {
    await bankService.deleteBank(routeParam(req.params.id), req.requestId);

    return res
      .status(200)
      .json({ success: true, message: "Bank deleted successfully." });
  }
}

export const bankController = new BankController();