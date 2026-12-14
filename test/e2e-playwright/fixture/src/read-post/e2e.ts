import { scenarioTest } from "spec-contract/playwright";
import { given } from "./given";
import { scenario } from "./scenario";
import { goBackToList } from "./steps/go-back-to-list";
import { openFirstPost } from "./steps/open-first-post";

scenarioTest(scenario).given(given).step(openFirstPost).step(goBackToList);
