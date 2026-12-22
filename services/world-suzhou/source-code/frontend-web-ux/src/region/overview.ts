import index from "virtual:suzhou-survey-overview";
import { resources } from "@libraries/city-runtime/resources";
import { decode, type Cell } from "./survey";

let data: Promise<Cell> | undefined;
export function overview() {
  return (data ??= resources
    .read(index.map(([, file]) => file))
    .then((raw) => decode(new Uint8Array(raw)))
    .catch((e) => {
      data = undefined;
      throw e;
    }));
}
