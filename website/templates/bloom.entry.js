import { no3d, page } from "./page.js";

page();
import("./bloom.js").then((scene) => scene.start()).catch(no3d);
