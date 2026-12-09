import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
let chromium;
try { ({chromium} = require(process.env.CINEVIZ_PLAYWRIGHT || '../vendor/playwright-core')); }
catch { ({chromium} = require('playwright-core')); }
export const launch = () => chromium.launch(process.env.CINEVIZ_CHROME ? {executablePath:process.env.CINEVIZ_CHROME} : {channel:'chrome'});
