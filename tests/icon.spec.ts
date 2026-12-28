import { expect, test } from "@playwright/test";

test("A test asks the running product for the icon its page names and gets a picture that is not empty.", async ({
  page,
}) => {
  await page.goto("/");
  for (const [rel, type] of [
    ["icon", "image/svg+xml"],
    ["apple-touch-icon", "image/png"],
  ]) {
    const link = page.locator(`link[rel="${rel}"]`);
    await expect(link).toHaveCount(1);
    // Asked from the page: only the browser knows the name the product is opened at.
    const got = await link.evaluate(async (named: HTMLLinkElement) => {
      const answer = await fetch(named.href);
      const picture = new Image();
      picture.src = URL.createObjectURL(await answer.blob());
      // Fails for what is no picture, such as the page itself, which the server gives for a missing file.
      await picture.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 32;
      const drawing = canvas.getContext("2d") as CanvasRenderingContext2D;
      drawing.drawImage(picture, 0, 0, 32, 32);
      const seen = drawing.getImageData(0, 0, 32, 32).data.some((value, at) => at % 4 === 3 && value > 0);
      return { status: answer.status, type: answer.headers.get("content-type"), seen };
    });
    expect(got).toEqual({ status: 200, type, seen: true });
  }
});
