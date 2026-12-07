// server/modules/bank/controllers/bankDonor.controller.ts
//
// Bank <-> donor endpoints: dashboard numbers and donor assignment.
// (Errors are handled by the global `errorHandler` — see bank.controller.ts.)
import type { Request, Response } from "express";
import { MATRATA_BANK_ID } from "../constants/bank.constants";
import { bankDonorService } from "../services/bankDonor.service";
import { assignDonorsSchema } from "../validators/bank.validator";
import { queryString } from "../utils/requestParams";

class BankDonorController {
  /** GET /api/banks/dashboard-stats?bankId=<id | MATRATA> */
  async getDashboardStats(req: Request, res: Response) {
    const bankId = queryString(req.query.bankId) ?? MATRATA_BANK_ID;
    const stats = await bankDonorService.getDashboardStats(bankId);

    return res.status(200).json({ success: true, data: stats });
  }

  /** GET /api/banks/donor-assignments */
  async listDonorAssignments(_req: Request, res: Response) {
    const donors = await bankDonorService.listDonorAssignments();

    return res
      .status(200)
      .json({ success: true, count: donors.length, data: donors });
  }

  /** PUT /api/banks/assign-donors   body: { bankId, donorIds } */
  async assignDonors(req: Request, res: Response) {
    const { bankId, donorIds } = assignDonorsSchema.parse(req.body);
    const result = await bankDonorService.assignDonors(
      bankId,
      donorIds,
      req.requestId,
    );

    return res.status(200).json({
      success: true,
      message: `${result.updated} donor(s) updated.`,
      data: result,
    });
  }
}

export const bankDonorController = new BankDonorController();