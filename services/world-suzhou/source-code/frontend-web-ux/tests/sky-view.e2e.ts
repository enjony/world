import { allPlaces } from "../src/region/stops";
import { test, expect } from "@playwright/test";
import { skyPlay } from "@libraries/city-runtime/tests/sky-play";

skyPlay(test, expect, "suzhou", "museum", "苏州博物馆", allPlaces.length);
