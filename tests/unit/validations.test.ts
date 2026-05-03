import { reviewSchema } from "@/lib/validations";

describe("validations", () => {
  it("validates review schema", () => {
    const result = reviewSchema.safeParse({ deviceId: "1", overallRating: 4, title: "Great phone", content: "Excellent phone with strong battery and camera performance.", pros: [], cons: [] });
    expect(result.success).toBe(true);
  });
});

