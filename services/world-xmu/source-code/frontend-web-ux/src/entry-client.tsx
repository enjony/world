import { boot } from "./pages/home/main";
import "./styles.css";

// The build-time React renderer already produced the whole HUD. Only Vite's
// empty development shell needs the client-side view library.
if (document.getElementById("world")) boot();
else if (!document.getElementById("page-state")) void import("./preview");
