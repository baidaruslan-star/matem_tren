import { afterEach, expect, it, vi } from "vitest";
import { buildPayload, submitResult } from "../src/services/results";

const attempt = {
  student: { surname: " Тестовий ", name: "Учень", cls: "8-А" },
  topic: "Тема",
  attempt: 2,
  start: new Date(2026, 0, 5, 9, 3, 7),
  end: new Date(2026, 0, 5, 9, 13, 12),
  maxSeconds: 2100,
  points: [1, 0, 1],
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("формат для скрипта вчителя", () => {
  expect(buildPayload(attempt)).toEqual({
    start: "05.01.2026 09:03:07", end: "05.01.2026 09:13:12", duration: "10:05",
    surname: "Тестовий", name: "Учень", cls: "8-А", topic: "Тема",
    attempt: 2, score: 2, grade: 2, tasks: [1, 0, 1],
  });
});
it("тривалість не перевищує ліміт", () => {
  expect(buildPayload({ ...attempt, maxSeconds: 60 }).duration).toBe("01:00");
});
it("надсилання: розробка, помилка мережі, невідомий клас", async () => {
  const fetchMock = vi.fn().mockRejectedValue(new TypeError("offline"));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("DEV", true);
  expect(await submitResult(8, attempt)).toBe("dev");
  expect(fetchMock).not.toHaveBeenCalled();
  vi.stubEnv("DEV", false);
  expect(await submitResult(8, attempt)).toBe("failed");
  expect(await submitResult(10, attempt)).toBe("no-endpoint");
});
