// The three policies of the notebook (section 13.3)
export const OUR_POLICY = {
  a_max: 0.03, b_max: 0.06, c_max: 0.1, d_max: 0.16, c_decision: "Approve", d_decision: "Review",
  max_late_rate: 0.5, burden_review: 0.35, burden_decline: 0.5, signs_review: 2,
};
export const PRESETS = {
  "Our policy": OUR_POLICY,
  Strict: { ...OUR_POLICY, c_decision: "Review" },
  Relaxed: { ...OUR_POLICY, d_decision: "Approve" },
};
