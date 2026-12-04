import { Locator } from "@playwright/test";

export const getFirstColumnShare = (table: Locator) => {
  return table.evaluate((element) => {
    const header = element.querySelector("[role=columnheader]");

    return header
      ? header.getBoundingClientRect().width / element.clientWidth
      : 0;
  });
};
