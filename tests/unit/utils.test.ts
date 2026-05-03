import { slugify, readTimeEstimate } from "@/lib/utils";

describe("utils", () => {
  it("slugifies text", () => {
    expect(slugify("Galaxy S Ultra")).toBe("galaxy-s-ultra");
  });

  it("estimates read time", () => {
    expect(readTimeEstimate("word ".repeat(250))).toBe(2);
  });
});

