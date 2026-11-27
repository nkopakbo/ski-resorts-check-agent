import { getResortWeather } from "./tools/ski-tools.js";

const weather = await getResortWeather({ resort: "Буковелі" });
console.log(JSON.stringify(weather, null, 2));
