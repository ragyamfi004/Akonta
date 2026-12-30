// Deploy with JWT checking off: the caller proves itself with the hook's signature instead (handler.js).
import { handle } from "./handler.js";
Deno.serve((req: Request) => handle(req, Deno.env.toObject()));
