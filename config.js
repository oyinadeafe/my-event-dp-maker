/* Public Supabase config for Event DP Maker.
   These are PUBLIC client values (safe to commit): the publishable key only
   allows what Row-Level Security permits (create an event, read an event). */
window.DPMAKER_CONFIG = {
  SUPABASE_URL: "https://lntyvzoywyakekewmgqh.supabase.co",
  SUPABASE_KEY: "sb_publishable_7oI-gN2ksWceqbWfeMruRg_UkbWFQBz",
  BUCKET: "frames",
  MAX_FRAME_BYTES: 4 * 1024 * 1024   // 4 MB guard per flyer
};
