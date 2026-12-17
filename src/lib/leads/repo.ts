import type { SupabaseClient } from "@supabase/supabase-js";
import type { LeadRepo } from "./submit";

/** Lead storage in Supabase Postgres. Server-only (uses the secret key's client). */
export function createSupabaseLeadRepo(db: SupabaseClient): LeadRepo {
  return {
    async saveReportWithLead(args) {
      const { data, error } = await db.rpc("save_report_with_lead", {
        p_public_id: args.publicId,
        p_workload: args.workload,
        p_results: args.results,
        p_prices_checked: args.pricesChecked,
        p_email: args.email,
        p_company_name: args.companyName,
        p_role: args.role,
        p_spend_band: args.spendBand,
        p_intent: args.intent,
      });
      if (error) throw new Error(`save_report_with_lead failed: ${error.message}`);
      if (typeof data !== "string") throw new Error("save_report_with_lead returned no id");
      return data;
    },

    async setEmailStatus(leadId, status) {
      const { error } = await db.from("leads").update({ email_status: status }).eq("id", leadId);
      if (error) throw new Error(`lead status update failed: ${error.message}`);
    },
  };
}
