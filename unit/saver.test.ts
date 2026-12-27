import { expect, test } from "vitest";
import { saver } from "../petal/ui/saver";

/** A save that finishes only when the test says so. */
function held() {
  const sent: boolean[] = [];
  let finish: (ok: boolean) => void = () => {};
  const save = (value: boolean) => {
    sent.push(value);
    return new Promise<void>((resolve, reject) => {
      finish = (ok) => (ok ? resolve() : reject(new Error("no")));
    });
  };
  const answer = async (ok: boolean) => {
    finish(ok);
    await new Promise((resolve) => setTimeout(resolve));
  };
  return { sent, save, answer };
}

test("quick presses are saved one at a time and end with what is shown", async () => {
  const server = held();
  let shown = false;
  const like = saver(
    false,
    (value) => (shown = value),
    () => {},
  );
  void like.set(true, server.save);
  void like.set(false, server.save);
  void like.set(true, server.save);
  void like.set(false, server.save);
  expect(server.sent).toEqual([true]);
  await server.answer(true);
  expect(server.sent).toEqual([true, false]);
  await server.answer(true);
  expect([shown, server.sent.length]).toEqual([false, 2]);
});

test("a failed save goes back to the last saved value and says so once", async () => {
  const server = held();
  let shown = false;
  let failures = 0;
  const like = saver(
    false,
    (value) => (shown = value),
    () => failures++,
  );
  void like.set(true, server.save);
  await server.answer(false);
  expect([shown, failures]).toEqual([false, 1]);
  // Pressed back while the save that fails was under way: the screen already matches, so nothing to say.
  void like.set(true, server.save);
  void like.set(false, server.save);
  await server.answer(false);
  expect([shown, failures, server.sent.length]).toEqual([false, 1, 2]);
});

test("a loaded value is taken, but not over a save under way", async () => {
  const server = held();
  let shown = false;
  const like = saver(
    false,
    (value) => (shown = value),
    () => {},
  );
  like.take(true);
  expect(shown).toBe(true);
  void like.set(false, server.save);
  like.take(true);
  expect(shown).toBe(false);
  await server.answer(true);
  expect(shown).toBe(false);
});
