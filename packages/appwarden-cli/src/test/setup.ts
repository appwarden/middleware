import { beforeAll } from "vitest"
import { setDebug } from "../utils/debug"

beforeAll(() => {
  setDebug(true)
})
