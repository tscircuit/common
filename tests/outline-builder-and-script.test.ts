import { expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { run } from "../scripts/replace-jlcpcb-footprints"
import { OutlineBuilder } from "../util/outlineBuilder"

test("OutlineBuilder.arcTo clamps undersized radius to half-chord so arc lands on endpoint", () => {
  const points = new OutlineBuilder(0, 0)
    .arcTo(10, 0, { radius: 3, sweep: true, segments: 8 })
    .toArray()

  const last = points[points.length - 1]
  expect(last.x).toBeCloseTo(10, 6)
  expect(last.y).toBeCloseTo(0, 6)

  expect(() =>
    new OutlineBuilder(0, 0).arcTo(10, 0, { radius: 0, segments: 8 }),
  ).toThrow()
  expect(() =>
    new OutlineBuilder(0, 0).arcTo(10, 0, { radius: 5, segments: 0 }),
  ).toThrow()
})

test("OutlineBuilder.corner guards negative/non-finite radius and avoids duplicate vertices at radius 0", () => {
  expect(() =>
    new OutlineBuilder(0, 0).lineTo(10, 0).corner({ radius: -2, turn: "cw" }),
  ).toThrow()

  const sharp = new OutlineBuilder(0, 0)
    .lineTo(10, 0)
    .corner({ radius: 0, turn: "cw" })
    .lineTo(10, 10)
    .toArray()
  expect(sharp).toEqual([
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ])
})

test("replace-jlcpcb-footprints rejects empty --threshold= instead of coercing to 0", async () => {
  await expect(run(["--threshold="])).rejects.toThrow(
    "--threshold must be a number from 0 to 1",
  )
})

test("replace-jlcpcb-footprints handles string supplierPartNumbers.jlcpcb without TypeError", async () => {
  const dir = mkdtempSync(join(process.cwd(), ".tmp-common-jlcpcb-str-"))
  const originalExitCode = process.exitCode
  try {
    writeFileSync(
      join(dir, "SamplePart.tsx"),
      `export const SamplePart = (props: any) => (
  <resistor
    resistance="1k"
    manufacturerPartNumber="TEST-0402"
    supplierPartNumbers={{ jlcpcb: "C12345" }}
    footprint="res_p1.51mm_pw0.81mm_ph0.86mm"
    {...props}
  />
)\n`,
    )
    process.exitCode = undefined
    await run([dir])
    expect(process.exitCode ?? 0).toBe(0)
  } finally {
    process.exitCode = originalExitCode
    rmSync(dir, { recursive: true, force: true })
  }
})
