import { no3d, page } from "./page.js";

page();
import("./bell.js").then((scene) => scene.start()).catch(no3d);
