import { test, expect } from "@playwright/test";
import { skyPlay } from "@libraries/city-runtime/tests/sky-play";

skyPlay(test, expect, "changsha", "taiping", "太平老街");
