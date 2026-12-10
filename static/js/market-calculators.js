(() => {
    const $ = id => document.getElementById(id);
    const uiTranslations = {
        mn: {
            'common-free': 'Үнэгүй тооцоолуур',
            'common-direction': 'Чиглэл',
            'common-long': 'Long',
            'common-short': 'Short',
            'common-balance': 'Дансны үлдэгдэл',
            'common-entry': 'Орох үнэ',
            'common-currency': 'Дансны валютын код',
            'common-currency-code': 'Валютын код',
            'common-initial-margin': 'Ойролцоо initial margin',
            'common-result-heading': 'Тооцооллын үр дүн',
            'common-reset': 'Цэвэрлэх',
            'common-reset-default': 'Анхны утга',
            'common-calculate': 'Тооцоолох',
            'common-related': 'Холбоотой хэрэгслүүд',
            'link-position': 'Position size / lot тооцоолуур',
            'link-liquidation': 'Liquidation тооцоолуур',
            'link-session': 'Session цаг',
            'link-risk': 'Эрсдэлийн анхааруулга',
            'invalid-number': '{label}-ээ зөв оруулна уу.',
            'pos-kicker': 'Эрсдэлийн хэмжээ · Гараар оруулах',
            'pos-title': 'Position Size ба Lot Calculator',
            'pos-lead': 'Stop-loss хүртэлх зай болон таны сонгосон эрсдэлийн хувиар USDT Futures-ийн quantity эсвэл Forex/XAUUSD-ийн lot хэмжээг тооцно.',
            'pos-input-title': 'Оролтын мэдээлэл',
            'pos-input-desc': 'Өөрийн данс, entry болон stop-loss утгыг оруулна уу.',
            'pos-mode-label': 'Зах зээлийн тооцоолол',
            'pos-mode-linear': 'USDT Futures · Linear',
            'pos-mode-lots': 'Forex / XAUUSD · Standard lot',
            'pos-symbol-label': 'Хос / хөрөнгийн нэр',
            'pos-symbol-help': 'Зөвхөн үр дүнгийн тайлбарт ашиглана; үнэ автоматаар татахгүй.',
            'pos-balance-help': 'USDT Futures-д USDT, Forex / XAUUSD-д дансны валютаар оруулна.',
            'pos-balance-help-lots': 'Forex / XAUUSD-д дансны валютын дүнгээр оруулна.',
            'pos-risk-label': 'Эрсдэлийн хувь (%)',
            'pos-entry-placeholder': 'Жишээ: 65000',
            'pos-stop-label': 'Stop-loss үнэ',
            'pos-stop-placeholder': 'Жишээ: 64000',
            'pos-leverage-label': 'Хөшүүрэг (margin estimate)',
            'pos-contract-label': 'Нэг standard lot-ын хэмжээ',
            'pos-contract-help': 'Forex-д түгээмэл жишээ: 100,000 нэгж; XAUUSD-д брокерын нөхцөлийг шалган өөрчилнө үү.',
            'pos-quote-label': 'Quote → дансны валютын ханш',
            'pos-quote-help': 'Quote валютын 1 нэгж дансны хэдэн валюттай тэнцэхийг оруулна. USD данс, XAUUSD-д ихэвчлэн 1.',
            'pos-calculate': 'Хэмжээг тооцоолох',
            'pos-result-desc': 'Энэ нь оролтуудаас гаргасан математикийн ойролцоо тооцоо юм.',
            'pos-size-label': 'Position size',
            'pos-units': 'нэгж',
            'pos-distance-label': 'Stop хүртэлх үнийн зай',
            'pos-risk-result-label': 'Дансны тооцоолсон эрсдэл',
            'pos-notional-label': 'Position notional',
            'pos-stop-percent-label': 'Entry-ээс stop хүртэл',
            'pos-note': 'USDT Futures-д quantity = эрсдэлийн дүн ÷ entry-stop зай. Lot тооцоонд contract size болон quote валютын ханшийг ашиглана.',
            'pos-details-title': 'Тооцооллын хамрах хүрээ',
            'pos-details': 'Комисс, funding, slippage, minimum lot/quantity болон бирж, брокерын contract-ийн нарийн нөхцөл ороогүй. Futures-ийн хэмжээ USDT-linear contract-ийн суурь нэгжээр гарна.',
            'pos-disclaimer': 'Тооцоолуур нь зөвхөн арифметик туслах хэрэгсэл бөгөөд арилжааны зөвлөгөө биш. Эрсдэлийн хувь, stop болон contract-ийн утгыг өөрөө нягталж, захиалга өгөхийн өмнө тухайн бирж/брокерын дүрмийг шалгана уу.',
            'pos-empty': 'Entry болон stop-loss үнээ оруулж тооцоолоорой.',
            'pos-balance-positive': 'Дансны үлдэгдэл 0-ээс их байх ёстой.',
            'pos-risk-range': 'Эрсдэлийн хувь 0-ээс их, 100-аас ихгүй байна.',
            'pos-prices-positive': 'Орох болон stop-loss үнэ 0-ээс их байна.',
            'pos-long-stop': 'Long байрлалд stop-loss үнэ орох үнээс доогуур байна.',
            'pos-short-stop': 'Short байрлалд stop-loss үнэ орох үнээс дээгүүр байна.',
            'pos-leverage-range': 'Хөшүүрэг 1–1000-ийн хооронд байна.',
            'pos-calc-impossible': 'Эдгээр утгаар тооцоолол хийх боломжгүй байна.',
            'pos-quantity-impossible': 'Эдгээр утгаар бодитой quantity гарсангүй.',
            'pos-currency-invalid': 'Дансны валютыг USD зэрэг 3–6 латин үсгээр оруулна уу.',
            'pos-contract-positive': 'Contract size болон хөрвүүлэх ханш 0-ээс их байна.',
            'pos-lot-impossible': 'Эдгээр утгаар бодитой lot хэмжээ гарсангүй.',
            'pos-notional-impossible': 'Эдгээр утгаар position-ийн хэмжээ эсвэл margin тооцоолох боломжгүй.',
            'pos-stop-percent-impossible': 'Орох үнэ болон stop-loss зайны харьцааг тооцоолох боломжгүй.',
            'pos-success': 'Тооцоолол бэлэн. Комисс, slippage болон бодит contract-ийн алхам ороогүй.',
            'liq-kicker': 'USDT linear · Isolated ойролцоо тооцоо',
            'liq-title': 'Futures-ийн liquidation үнийн тооцоолуур',
            'liq-lead': 'Entry, position notional, хөшүүрэг, maintenance margin болон нэмэлт collateral-д үндэслэн liquidation түвшнийг ойролцоогоор бодно.',
            'liq-badge': 'Зөвхөн ойролцоо тооцоо',
            'liq-input-title': 'Position-ийн параметр',
            'liq-input-desc': 'Isolated, linear USDT Futures-ийн загвараар тооцно.',
            'liq-entry-label': 'Entry price (USDT)',
            'liq-entry-placeholder': 'Жишээ: 65000',
            'liq-notional-label': 'Position notional (USDT)',
            'liq-notional-help': 'Position-ийн нийт хэмжээ; margin-ийн хэмжээтэй андуурч болохгүй.',
            'liq-leverage-label': 'Хөшүүрэг (x)',
            'liq-mmr-label': 'Maintenance margin rate (%)',
            'liq-mmr-help': 'Бирж болон position tier-ээс хамаарч өөр; биржийн хүснэгтээс шалгаж өөрчилнө.',
            'liq-extra-label': 'Нэмэлт isolated margin (USDT)',
            'liq-extra-help': 'Position-д нэмсэн collateral. Cross margin-ийн бусад хөрөнгийг энэ тооцоонд оруулахгүй.',
            'liq-calculate': 'Liquidation үнийг бодох',
            'liq-result-heading': 'Ойролцоо түвшин',
            'liq-result-desc': 'Биржийн бодит liquidation price-ийг баталгаажуулахгүй.',
            'liq-price-label': 'Тооцоолсон liquidation price',
            'liq-distance-label': 'Entry-ээс эсрэг чиглэлд',
            'liq-quantity-label': 'Тооцоолсон quantity',
            'liq-margin-label': 'Initial margin + нэмэлт margin',
            'liq-maintenance-label': 'Түвшин дээрх maintenance margin',
            'liq-note': 'Өндөр хөшүүрэг, нэмэлт margin, maintenance rate болон position notional нь үр дүнд нөлөөлнө. Тооцоолуурт зах зээлийн үнэ татахгүй.',
            'liq-details-title': 'Загварын томьёо ба хязгаарлалт',
            'liq-details': 'Quantity = notional ÷ entry. Long: (notional − initial margin) ÷ [quantity × (1 − MMR)]. Short: (notional + initial margin) ÷ [quantity × (1 + MMR)]. Биржийн maintenance tier, mark price, fee, funding болон cross-margin тооцоог орхисон.',
            'liq-disclaimer': 'Энэ бол сургалт, тооцооллын зориулалттай ойролцоо загвар болохоос арилжааны зөвлөгөө биш. Бирж бүрийн liquidation арга, maintenance tier болон шимтгэл өөр байдаг тул бодит position-ийн түвшнийг бирж дээрээс шалгана уу.',
            'liq-empty': 'Entry үнийг оруулж liquidation түвшнээ тооцоолоорой.',
            'liq-prices-positive': 'Орох үнэ болон notional 0-ээс их байна.',
            'liq-leverage-range': 'Хөшүүрэг 1–1000-ийн хооронд байна.',
            'liq-mmr-range': 'Maintenance margin rate 0-ээс их буюу 100%-аас бага байна.',
            'liq-extra-nonnegative': 'Нэмэлт margin сөрөг байж болохгүй.',
            'liq-quantity-impossible': 'Эдгээр утгаар position-ийн хэмжээ тооцоолох боломжгүй байна.',
            'liq-price-impossible': 'Эдгээр утгаар liquidation түвшин тооцоолох боломжгүй байна.',
            'liq-no-positive-price': 'Эдгээр оролтоор эерэг liquidation үнэ гарахгүй байна. Нэмэлт margin болон хөшүүргээ шалгана уу.',
            'liq-metrics-impossible': 'Эдгээр утгаар liquidation хэмжигдэхүүн тооцоолох боломжгүй байна.',
            'liq-success': 'Ойролцоо тооцоолол бэлэн. Биржийн бодит түвшин өөр байж болно.',
            'liq-warning': 'Оруулсан MMR болон margin-аар босго entry-ийн эсрэг талд гарлаа. Параметрүүдээ дахин шалгана уу.',
            'session-kicker': 'Forex market hours · Зуны/өвлийн цагт нийцнэ',
            'session-title': 'Арилжааны Session ба Killzone',
            'session-lead': 'Гол Forex session-уудын орон нутгийн цаг болон Улаанбаатарын UTC+8 цагийг харьцуулж, Нью-Йоркийн цагт суурилсан killzone цонхыг дагаарай.',
            'session-clock-label': 'Улаанбаатарын одоогийн цаг',
            'session-market-heading': 'Дэлхийн Forex session-ууд',
            'session-market-desc': 'Стандарт бүсийн цаг. Лондон, Нью-Йоркийн UBT цаг зуны/өвлийн цагийн өөрчлөлтөөр дагаж шинэчлэгдэнэ.',
            'session-calculating': 'Цаг тооцоолж байна…',
            'session-sydney': 'Сидней',
            'session-tokyo': 'Токио',
            'session-london': 'Лондон',
            'session-new-york': 'Нью-Йорк',
            'session-local-time-sydney': 'Australia/Sydney · орон нутгийн цаг',
            'session-local-time-tokyo': 'Asia/Tokyo · орон нутгийн цаг',
            'session-local-time-london': 'Europe/London · орон нутгийн цаг',
            'session-local-time-new-york': 'America/New_York · орон нутгийн цаг',
            'killzone-heading': 'ICT Killzone цагийн цонх',
            'killzone-desc': 'Нью-Йоркийн орон нутгийн цагаас Улаанбаатарын цаг руу хөрвүүлэв.',
            'killzone-asia': 'Asia Killzone',
            'killzone-london': 'London Killzone',
            'killzone-new-york': 'New York Killzone',
            'killzone-asia-time': '20:00–00:00 · Нью-Йорк',
            'killzone-london-time': '02:00–05:00 · Нью-Йорк',
            'killzone-new-york-time': '07:00–10:00 · Нью-Йорк',
            'session-note': 'Цагууд нь нийтлэг Forex session болон ICT killzone жишиг хуваарь; брокер, баярын өдөр болон эх сурвалжаас шалтгаалан зөрж болно. Killzone нь арилжааны сигнал биш. Крипто зах зээл 24/7 ажилладаг.',
            'session-open': 'Нээлттэй',
            'session-closed': 'Хаалттай',
            'session-break': 'Forex амралтын завсарлага',
            'session-active': 'Идэвхтэй цонх',
            'session-inactive': 'Идэвхгүй',
            'session-forex-open': 'Forex долоо хоногийн арилжаа нээлттэй',
            'session-forex-closed': 'Forex долоо хоногийн амралт · Крипто 24/7',
            'session-next-day': '(+1 өдөр)',
            'compound-kicker': 'Нийлмэл өсөлт · Хувилбарын төлөвлөгч',
            'compound-title': 'Нийлмэл өсөлтийн төлөвлөгч',
            'compound-lead': 'Эхлэх дансны үлдэгдэл, өдөр тутмын эсвэл долоо хоногийн өсөлтийн хувийг сонгоод 2–5%-ийн хувилбаруудыг 3, 6, 12 сарын хугацаанд харьцуулна.',
            'compound-badge': 'Үнэгүй төлөвлөгч',
            'compound-input-title': 'Төлөвлөгөөний оролт',
            'compound-input-desc': 'Ашгийг үе бүрд дансандаа нэмж тооцох хувилбараа сонгоно уу.',
            'compound-frequency-label': 'Өсөлтийн давтамж',
            'compound-daily-option': 'Өдөр бүр · жилд 252 trading day',
            'compound-weekly-option': 'Долоо хоног бүр · жилд 52 долоо хоног',
            'compound-rate-label': 'Нэг үеийн зорилтот өсөлт',
            'compound-rate-help': 'Хүснэгтэд 2%, 3%, 4%, 5%-ийн бүх хувилбар харагдана.',
            'compound-target-heading': 'Нэг үеийн зорилт',
            'compound-target-profit-label': 'Сонгосон хувийн зорилтот ашиг',
            'compound-next-balance-label': 'Нэг үеийн дараах үлдэгдэл',
            'compound-period-basis-label': 'Тооцооны хугацааны суурь',
            'compound-note': 'Ашгийг үе бүрд бүрэн дахин хөрөнгө оруулсан, өсөлт тогтмол гэсэн математикийн таамаглал.',
            'compound-table-title': 'Өсөлтийн хувилбарууд',
            'compound-table-desc': 'Нүд бүрт хугацааны эцсийн үлдэгдэл болон эхлэх данснаас нэмэгдэх ашгийг харуулна.',
            'compound-table-aria': 'Нийлмэл өсөлтийн үр дүнгийн хүснэгт',
            'compound-column-rate': 'Нэг үеийн өсөлт',
            'compound-column-3m': '3 сар',
            'compound-column-6m': '6 сар',
            'compound-column-12m': '12 сар',
            'compound-assumptions': 'Өдөр бүрийн тооцоонд сард 21 trading day (жилд 252), долоо хоногийн тооцоонд жилд 52 үе гэж үзнэ. Амралтын өдөр, алдагдал, шимтгэл, татвар болон мөнгө таталтыг тооцоогүй.',
            'compound-disclaimer': 'Энэ хүснэгт нь тогтмол өдөр тутмын/долоо хоногийн ашиг амласан хэрэг биш, зөвхөн нөхцөлт нийлмэл өсөлтийн жишээ юм. Бодит арилжаанд алдагдал гарч, бүх хөрөнгөө алдах эрсдэлтэй; арилжааны зөвлөгөө биш.',
            'compound-period-daily': 'өдөр',
            'compound-period-weekly': 'долоо хоног',
            'compound-period-label': 'Сонгосон {period} тутмын өсөлтийн зорилт',
            'compound-basis-daily': '21 өдөр/сар',
            'compound-basis-weekly': '52 долоо хоног/жил',
            'compound-profit-suffix': 'ашиг',
            'compound-status-success': 'Хүснэгт шинэчлэгдлээ. Энэ нь зөвхөн тогтмол өсөлтийн математик хувилбар.',
            'compound-balance-positive': 'Эхлэх үлдэгдэл 0-ээс их байна.',
            'compound-rate-invalid': 'Өсөлтийн хувиа зөв сонгоно уу.',
            'compound-currency-invalid': 'Валютын кодыг USD зэрэг 3–6 латин үсгээр оруулна уу.',
            'compound-rate-range': 'Нэг үеийн өсөлтийг 2–5%-ийн сонголтоос сонгоно уу.',
            'compound-frequency-invalid': 'Өсөлтийн давтамжийг өдөр эсвэл долоо хоногоор сонгоно уу.',
            'compound-amount-overflow': 'Энэ үлдэгдэлд тооцоолсон дүн хэт их байна.',
            'compound-projection-overflow': 'Энэ үлдэгдэлд зарим хугацааны тооцоо хэт их байна.'
        },
        en: {
            'common-free': 'Free calculator',
            'common-direction': 'Direction',
            'common-long': 'Long',
            'common-short': 'Short',
            'common-balance': 'Account balance',
            'common-entry': 'Entry price',
            'common-currency': 'Account currency code',
            'common-currency-code': 'Currency code',
            'common-initial-margin': 'Estimated initial margin',
            'common-result-heading': 'Calculation results',
            'common-reset': 'Reset',
            'common-reset-default': 'Restore defaults',
            'common-calculate': 'Calculate',
            'common-related': 'Related tools',
            'link-position': 'Position size / lot calculator',
            'link-liquidation': 'Liquidation calculator',
            'link-session': 'Trading session clock',
            'link-risk': 'Risk warning',
            'invalid-number': 'Enter a valid {label}.',
            'pos-kicker': 'Risk sizing · Manual inputs',
            'pos-title': 'Position Size & Lot Calculator',
            'pos-lead': 'Calculate a USDT Futures quantity or Forex/XAUUSD lot size from the stop-loss distance and your chosen account risk.',
            'pos-input-title': 'Trade inputs',
            'pos-input-desc': 'Enter your account, entry, and stop-loss values.',
            'pos-mode-label': 'Market calculation',
            'pos-mode-linear': 'USDT Futures · Linear',
            'pos-mode-lots': 'Forex / XAUUSD · Standard lot',
            'pos-symbol-label': 'Pair / asset',
            'pos-symbol-help': 'Used only to label the result; no prices are fetched.',
            'pos-balance-help': 'Enter USDT for USDT Futures, or your account currency for Forex / XAUUSD.',
            'pos-balance-help-lots': 'Enter the amount in your account currency for Forex / XAUUSD.',
            'pos-risk-label': 'Risk percentage (%)',
            'pos-entry-placeholder': 'Example: 65000',
            'pos-stop-label': 'Stop-loss price',
            'pos-stop-placeholder': 'Example: 64000',
            'pos-leverage-label': 'Leverage (margin estimate)',
            'pos-contract-label': 'Units per standard lot',
            'pos-contract-help': 'Common Forex example: 100,000 units; check and adjust the broker contract size for XAUUSD.',
            'pos-quote-label': 'Quote-to-account currency rate',
            'pos-quote-help': 'Enter how much one quote-currency unit is worth in your account currency. Often 1 for a USD account and XAUUSD.',
            'pos-calculate': 'Calculate position size',
            'pos-result-desc': 'A mathematical estimate based on the values you entered.',
            'pos-size-label': 'Position size',
            'pos-units': 'units',
            'pos-distance-label': 'Price distance to stop',
            'pos-risk-result-label': 'Estimated account risk',
            'pos-notional-label': 'Position notional',
            'pos-stop-percent-label': 'Entry-to-stop distance',
            'pos-note': 'For USDT Futures, quantity = risk amount ÷ entry-to-stop distance. Lot sizing uses contract size and the quote-currency conversion rate.',
            'pos-details-title': 'Calculation scope',
            'pos-details': 'Commission, funding, slippage, minimum lot/quantity, and exact exchange or broker contract rules are excluded. Futures quantity is in the base units of a USDT-linear contract.',
            'pos-disclaimer': 'This is an arithmetic aid, not trading advice. Verify your risk, stop, and contract values, and check your exchange or broker rules before placing an order.',
            'pos-empty': 'Enter an entry price and stop-loss to calculate.',
            'pos-balance-positive': 'Account balance must be greater than zero.',
            'pos-risk-range': 'Risk percentage must be greater than 0 and no more than 100.',
            'pos-prices-positive': 'Entry and stop-loss prices must be greater than zero.',
            'pos-long-stop': 'For a long position, the stop-loss must be below entry.',
            'pos-short-stop': 'For a short position, the stop-loss must be above entry.',
            'pos-leverage-range': 'Leverage must be between 1 and 1000.',
            'pos-calc-impossible': 'These values cannot be used for a valid calculation.',
            'pos-quantity-impossible': 'These values did not produce a valid quantity.',
            'pos-currency-invalid': 'Enter a 3–6 letter currency code, such as USD.',
            'pos-contract-positive': 'Contract size and conversion rate must be greater than zero.',
            'pos-lot-impossible': 'These values did not produce a valid lot size.',
            'pos-notional-impossible': 'Position size or margin could not be calculated from these values.',
            'pos-stop-percent-impossible': 'The entry-to-stop ratio could not be calculated.',
            'pos-success': 'Calculation ready. Commission, slippage, and actual contract increments are excluded.',
            'liq-kicker': 'USDT linear · Isolated estimate',
            'liq-title': 'Futures Liquidation Price',
            'liq-lead': 'Estimate a liquidation level from entry, position notional, leverage, maintenance margin, and additional collateral.',
            'liq-badge': 'Estimate only',
            'liq-input-title': 'Position parameters',
            'liq-input-desc': 'Uses an isolated, linear USDT Futures model.',
            'liq-entry-label': 'Entry price (USDT)',
            'liq-entry-placeholder': 'Example: 65000',
            'liq-notional-label': 'Position notional (USDT)',
            'liq-notional-help': 'Total position value; do not confuse it with the margin amount.',
            'liq-leverage-label': 'Leverage (x)',
            'liq-mmr-label': 'Maintenance margin rate (%)',
            'liq-mmr-help': 'Varies by exchange and position tier; check and adjust using the exchange schedule.',
            'liq-extra-label': 'Additional isolated margin (USDT)',
            'liq-extra-help': 'Collateral added to this position. Other cross-margin assets are not included.',
            'liq-calculate': 'Calculate liquidation price',
            'liq-result-heading': 'Estimated level',
            'liq-result-desc': 'Does not verify the actual liquidation price on an exchange.',
            'liq-price-label': 'Estimated liquidation price',
            'liq-distance-label': 'Distance from entry in the adverse direction',
            'liq-quantity-label': 'Estimated quantity',
            'liq-margin-label': 'Initial margin + added margin',
            'liq-maintenance-label': 'Maintenance margin at this level',
            'liq-note': 'Leverage, added margin, maintenance rate, and position notional affect the result. No market prices are fetched.',
            'liq-details-title': 'Model formula and limitations',
            'liq-details': 'Quantity = notional ÷ entry. Long: (notional − initial margin) ÷ [quantity × (1 − MMR)]. Short: (notional + initial margin) ÷ [quantity × (1 + MMR)]. Exchange maintenance tiers, mark price, fees, funding, and cross margin are excluded.',
            'liq-disclaimer': 'This is an approximate model for educational and calculation purposes, not trading advice. Liquidation methods, maintenance tiers, and fees vary by exchange; verify actual position levels on your exchange.',
            'liq-empty': 'Enter an entry price to estimate the liquidation level.',
            'liq-prices-positive': 'Entry price and notional must be greater than zero.',
            'liq-leverage-range': 'Leverage must be between 1 and 1000.',
            'liq-mmr-range': 'Maintenance margin rate must be at least 0 and less than 100%.',
            'liq-extra-nonnegative': 'Additional margin cannot be negative.',
            'liq-quantity-impossible': 'Position quantity could not be calculated from these values.',
            'liq-price-impossible': 'Liquidation level could not be calculated from these values.',
            'liq-no-positive-price': 'These inputs produce no positive liquidation price. Check the added margin and leverage.',
            'liq-metrics-impossible': 'Liquidation metrics could not be calculated from these values.',
            'liq-success': 'Approximate estimate ready. The actual exchange level may differ.',
            'liq-warning': 'With this MMR and margin, the threshold is on the other side of entry. Recheck the parameters.',
            'session-kicker': 'Forex market hours · DST aware',
            'session-title': 'Trading Sessions & Killzones',
            'session-lead': 'Compare major Forex sessions in their local time and Ulaanbaatar UTC+8, and track New York-based killzone windows.',
            'session-clock-label': 'Current Ulaanbaatar time',
            'session-market-heading': 'Global Forex sessions',
            'session-market-desc': 'Standard session hours. Ulaanbaatar conversion for London and New York updates with daylight-saving changes.',
            'session-calculating': 'Calculating times…',
            'session-sydney': 'Sydney',
            'session-tokyo': 'Tokyo',
            'session-london': 'London',
            'session-new-york': 'New York',
            'session-local-time-sydney': 'Australia/Sydney · local time',
            'session-local-time-tokyo': 'Asia/Tokyo · local time',
            'session-local-time-london': 'Europe/London · local time',
            'session-local-time-new-york': 'America/New_York · local time',
            'killzone-heading': 'ICT Killzone windows',
            'killzone-desc': 'Converted from New York local time to Ulaanbaatar time.',
            'killzone-asia': 'Asia Killzone',
            'killzone-london': 'London Killzone',
            'killzone-new-york': 'New York Killzone',
            'killzone-asia-time': '20:00–00:00 · New York',
            'killzone-london-time': '02:00–05:00 · New York',
            'killzone-new-york-time': '07:00–10:00 · New York',
            'session-note': 'These are commonly used Forex session and ICT killzone schedules; they may vary by broker, holiday, or source. Killzones are not trading signals. Crypto markets operate 24/7.',
            'session-open': 'Open',
            'session-closed': 'Closed',
            'session-break': 'Forex weekend break',
            'session-active': 'Active window',
            'session-inactive': 'Inactive',
            'session-forex-open': 'Forex weekly market is open',
            'session-forex-closed': 'Forex weekly market is closed · Crypto 24/7',
            'session-next-day': '(+1 day)',
            'compound-kicker': 'Compound growth · Scenario planner',
            'compound-title': 'Compound Growth Planner',
            'compound-lead': 'Choose a starting balance and daily or weekly growth rate to compare 2–5% scenarios over 3, 6, and 12 months.',
            'compound-badge': 'Free planner',
            'compound-input-title': 'Plan inputs',
            'compound-input-desc': 'Choose a scenario that reinvests the growth back into the balance each period.',
            'compound-frequency-label': 'Compounding frequency',
            'compound-daily-option': 'Daily · 252 trading days per year',
            'compound-weekly-option': 'Weekly · 52 weeks per year',
            'compound-rate-label': 'Target growth per period',
            'compound-rate-help': 'The table shows all 2%, 3%, 4%, and 5% scenarios.',
            'compound-target-heading': 'One-period target',
            'compound-target-profit-label': 'Profit target at selected rate',
            'compound-next-balance-label': 'Balance after one period',
            'compound-period-basis-label': 'Period assumption',
            'compound-note': 'Mathematical scenario assuming the full gain is reinvested and the rate stays constant each period.',
            'compound-table-title': 'Growth scenarios',
            'compound-table-desc': 'Each cell shows the ending balance and profit added to the starting balance.',
            'compound-table-aria': 'Compound growth results table',
            'compound-column-rate': 'Growth per period',
            'compound-column-3m': '3 months',
            'compound-column-6m': '6 months',
            'compound-column-12m': '12 months',
            'compound-assumptions': 'Daily calculations use 21 trading days per month (252 per year); weekly calculations use 52 periods per year. Weekends, losses, fees, taxes, and withdrawals are excluded.',
            'compound-disclaimer': 'This table does not promise a fixed daily or weekly profit; it is only a conditional compound-growth example. Real trading can incur losses, including the loss of all capital. Not financial advice.',
            'compound-period-daily': 'day',
            'compound-period-weekly': 'week',
            'compound-period-label': 'Target growth per {period}',
            'compound-basis-daily': '21 trading days/month',
            'compound-basis-weekly': '52 weeks/year',
            'compound-profit-suffix': 'profit',
            'compound-status-success': 'Table updated. This is a fixed-growth mathematical scenario only.',
            'compound-balance-positive': 'Starting balance must be greater than zero.',
            'compound-rate-invalid': 'Select a valid growth rate.',
            'compound-currency-invalid': 'Enter a 3–6 letter currency code, such as USD.',
            'compound-rate-range': 'Choose a growth rate from 2% to 5%.',
            'compound-frequency-invalid': 'Choose daily or weekly compounding.',
            'compound-amount-overflow': 'The calculated amount is too large for this balance.',
            'compound-projection-overflow': 'Some projections are too large for this balance.'
        }
    };

    if (typeof window.translations === 'undefined') window.translations = { mn: {}, en: {} };
    Object.keys(uiTranslations).forEach(language => {
        window.translations[language] = {
            ...window.translations[language],
            ...uiTranslations[language]
        };
    });

    function translate(key) {
        const language = localStorage.getItem('lang') === 'en' ? 'en' : 'mn';
        return uiTranslations[language][key] || key;
    }

    const zonedFormatters = new Map();

    function getZonedFormatter(timeZone) {
        if (!zonedFormatters.has(timeZone)) {
            zonedFormatters.set(timeZone, new Intl.DateTimeFormat('en-US', {
                timeZone,
                weekday: 'short',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23'
            }));
        }
        return zonedFormatters.get(timeZone);
    }

    function numberFrom(id, label) {
        const input = $(id);
        const value = input ? input.valueAsNumber : NaN;
        if (!Number.isFinite(value)) throw new Error(translate('invalid-number').replace('{label}', label));
        return value;
    }

    function formatted(value, digits = 2) {
        if (!Number.isFinite(value)) return '—';
        return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(value);
    }

    function setMetric(id, value) {
        const element = $(id);
        if (element) element.textContent = value;
    }

    function setStatus(id, message, type = '') {
        const element = $(id);
        if (!element) return;
        element.textContent = message;
        element.className = `calc-status${type ? ` is-${type}` : ''}`;
    }

    function resetMetrics(ids) {
        ids.forEach(id => setMetric(id, '—'));
    }

    function initPositionCalculator() {
        const form = $('position-form');
        const mode = $('position-mode');
        const side = $('position-side');
        const contractFields = $('contract-fields');
        const resultIds = [
            'position-risk',
            'position-distance',
            'position-size',
            'position-notional',
            'position-margin',
            'position-stop-percent'
        ];

        function calculate() {
            contractFields.hidden = mode.value !== 'lots';
            $('position-balance-help').textContent = mode.value === 'lots'
                ? translate('pos-balance-help-lots')
                : translate('pos-balance-help');
            resetMetrics(resultIds);

            if (!$('position-entry').value || !$('position-stop').value) {
                setStatus('position-status', translate('pos-empty'));
                return;
            }

            try {
                const balance = numberFrom('position-balance', translate('common-balance'));
                const riskPercent = numberFrom('position-risk-percent', translate('pos-risk-label'));
                const entry = numberFrom('position-entry', translate('common-entry'));
                const stop = numberFrom('position-stop', translate('pos-stop-label'));
                const leverage = numberFrom('position-leverage', translate('pos-leverage-label'));
                const symbol = $('position-symbol').value.trim().toUpperCase() || 'Хөрөнгө';
                const direction = side.value;

                if (balance <= 0) throw new Error(translate('pos-balance-positive'));
                if (riskPercent <= 0 || riskPercent > 100) {
                    throw new Error(translate('pos-risk-range'));
                }
                if (entry <= 0 || stop <= 0) throw new Error(translate('pos-prices-positive'));
                if (direction === 'long' ? stop >= entry : stop <= entry) {
                    throw new Error(translate(direction === 'long' ? 'pos-long-stop' : 'pos-short-stop'));
                }
                if (leverage < 1 || leverage > 1000) throw new Error(translate('pos-leverage-range'));

                const distance = Math.abs(entry - stop);
                const riskAmount = balance * riskPercent / 100;
                if (!Number.isFinite(distance) || !Number.isFinite(riskAmount) || riskAmount <= 0) {
                    throw new Error(translate('pos-calc-impossible'));
                }
                let sizeText;
                let notional;
                let margin;
                let currency;

                if (mode.value === 'linear') {
                    const quantity = riskAmount / distance;
                    notional = quantity * entry;
                    margin = notional / leverage;
                    currency = 'USDT';
                    const baseAsset = symbol.replace(/(USDT|USDC|BUSD|FDUSD|USD)$/i, '') || 'суурь нэгж';
                    sizeText = `${formatted(quantity, 8)} ${baseAsset}`;
                    if (!Number.isFinite(quantity) || quantity <= 0) {
                        throw new Error(translate('pos-quantity-impossible'));
                    }
                } else {
                    const contractSize = numberFrom('position-contract-size', translate('pos-contract-label'));
                    const quoteRate = numberFrom('position-quote-rate', translate('pos-quote-label'));
                    const currencyInput = $('position-currency').value.trim().toUpperCase();
                    if (!/^[A-Z]{3,6}$/.test(currencyInput)) {
                        throw new Error(translate('pos-currency-invalid'));
                    }
                    if (contractSize <= 0 || quoteRate <= 0) {
                        throw new Error(translate('pos-contract-positive'));
                    }
                    const lossPerLot = distance * contractSize * quoteRate;
                    const lots = riskAmount / lossPerLot;
                    const units = lots * contractSize;
                    notional = units * entry * quoteRate;
                    margin = notional / leverage;
                    currency = currencyInput;
                    sizeText = `${formatted(lots, 8)} lot · ${formatted(units, 2)} ${translate('pos-units')}`;
                    if (!Number.isFinite(lots) || lots <= 0 || !Number.isFinite(units) || units <= 0) {
                        throw new Error(translate('pos-lot-impossible'));
                    }
                }

                if (!Number.isFinite(notional) || notional <= 0 || !Number.isFinite(margin)) {
                    throw new Error(translate('pos-notional-impossible'));
                }
                const stopPercent = distance / entry * 100;
                if (!Number.isFinite(stopPercent)) {
                    throw new Error(translate('pos-stop-percent-impossible'));
                }
                setMetric('position-risk', `${formatted(riskAmount)} ${currency}`);
                setMetric('position-distance', formatted(distance, 8));
                setMetric('position-size', sizeText);
                setMetric('position-notional', `${formatted(notional)} ${currency}`);
                setMetric('position-margin', `${formatted(margin)} ${currency}`);
                setMetric('position-stop-percent', `${formatted(stopPercent, 3)}%`);
                setStatus('position-status', translate('pos-success'), 'success');
            } catch (error) {
                setStatus('position-status', error.message, 'error');
            }
        }

        mode.addEventListener('change', calculate);
        form.addEventListener('input', calculate);
        form.addEventListener('change', calculate);
        form.addEventListener('submit', event => {
            event.preventDefault();
            calculate();
        });
        form.addEventListener('reset', () => window.setTimeout(calculate, 0));
        calculate();
        return calculate;
    }

    function initLiquidationCalculator() {
        const form = $('liquidation-form');
        const resultIds = [
            'liquidation-price',
            'liquidation-distance',
            'liquidation-quantity',
            'liquidation-initial-margin',
            'liquidation-maintenance'
        ];

        function calculate() {
            resetMetrics(resultIds);
            if (!$('liquidation-entry').value) {
                setStatus('liquidation-status', translate('liq-empty'));
                return;
            }
            try {
                const entry = numberFrom('liquidation-entry', translate('liq-entry-label'));
                const notional = numberFrom('liquidation-notional', translate('liq-notional-label'));
                const leverage = numberFrom('liquidation-leverage', translate('liq-leverage-label'));
                const maintenanceRate = numberFrom('liquidation-mmr', translate('liq-mmr-label')) / 100;
                const extraMargin = numberFrom('liquidation-extra-margin', translate('liq-extra-label'));
                const direction = $('liquidation-side').value;

                if (entry <= 0 || notional <= 0) throw new Error(translate('liq-prices-positive'));
                if (leverage < 1 || leverage > 1000) throw new Error(translate('liq-leverage-range'));
                if (maintenanceRate < 0 || maintenanceRate >= 1) {
                    throw new Error(translate('liq-mmr-range'));
                }
                if (extraMargin < 0) throw new Error(translate('liq-extra-nonnegative'));

                const quantity = notional / entry;
                const initialMargin = notional / leverage + extraMargin;
                if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(initialMargin)) {
                    throw new Error(translate('liq-quantity-impossible'));
                }
                const liquidationPrice = direction === 'long'
                    ? (notional - initialMargin) / (quantity * (1 - maintenanceRate))
                    : (notional + initialMargin) / (quantity * (1 + maintenanceRate));

                setMetric('liquidation-quantity', formatted(quantity, 8));
                setMetric('liquidation-initial-margin', `${formatted(initialMargin)} USDT`);

                if (!Number.isFinite(liquidationPrice)) {
                    throw new Error(translate('liq-price-impossible'));
                }
                if (liquidationPrice <= 0) {
                    setStatus('liquidation-status', translate('liq-no-positive-price'), 'warning');
                    return;
                }

                const isAdverseThreshold = direction === 'long'
                    ? liquidationPrice < entry
                    : liquidationPrice > entry;
                const distancePercent = Math.abs(liquidationPrice - entry) / entry * 100;
                const maintenanceAtPrice = quantity * liquidationPrice * maintenanceRate;
                if (!Number.isFinite(distancePercent) || !Number.isFinite(maintenanceAtPrice)) {
                    throw new Error(translate('liq-metrics-impossible'));
                }
                setMetric('liquidation-price', `${formatted(liquidationPrice, 8)} USDT`);
                setMetric('liquidation-distance', `${formatted(distancePercent, 3)}%`);
                setMetric('liquidation-maintenance', `${formatted(maintenanceAtPrice)} USDT`);
                setStatus(
                    'liquidation-status',
                    isAdverseThreshold
                        ? translate('liq-success')
                        : translate('liq-warning'),
                    isAdverseThreshold ? 'success' : 'warning'
                );
            } catch (error) {
                setStatus('liquidation-status', error.message, 'error');
            }
        }

        form.addEventListener('input', calculate);
        form.addEventListener('change', calculate);
        form.addEventListener('submit', event => {
            event.preventDefault();
            calculate();
        });
        form.addEventListener('reset', () => window.setTimeout(calculate, 0));
        calculate();
        return calculate;
    }

    function getZonedParts(date, timeZone) {
        const parts = getZonedFormatter(timeZone).formatToParts(date);
        const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
        return {
            weekday: values.weekday,
            year: Number(values.year),
            month: Number(values.month),
            day: Number(values.day),
            hour: Number(values.hour),
            minute: Number(values.minute),
            second: Number(values.second)
        };
    }

    function getZoneOffsetMinutes(date, timeZone) {
        const parts = getZonedParts(date, timeZone);
        const localAsUtc = Date.UTC(
            parts.year,
            parts.month - 1,
            parts.day,
            parts.hour,
            parts.minute,
            parts.second
        );
        return Math.round((localAsUtc - date.getTime()) / 60000);
    }

    function formatClock(totalMinutes) {
        const normalized = ((totalMinutes % 1440) + 1440) % 1440;
        const hours = Math.floor(normalized / 60).toString().padStart(2, '0');
        const minutes = (normalized % 60).toString().padStart(2, '0');
        return `${hours}:${minutes}`;
    }

    function formatUbtRange(start, end, offsetMinutes) {
        const duration = end - start;
        const ubtStart = ((start - offsetMinutes + 480) % 1440 + 1440) % 1440;
        const rawEnd = ubtStart + duration;
        const suffix = rawEnd >= 1440 ? ` ${translate('session-next-day')}` : '';
        return `${formatClock(ubtStart)}–${formatClock(rawEnd)} UBT${suffix}`;
    }

    function isWithinWindow(minute, start, end) {
        return end > start
            ? minute >= start && minute < end
            : minute >= start || minute < end;
    }

    function forexMarketIsOpen(newYorkParts) {
        const weekday = newYorkParts.weekday;
        const minute = newYorkParts.hour * 60 + newYorkParts.minute;
        if (weekday === 'Sat') return false;
        if (weekday === 'Sun') return minute >= 17 * 60;
        if (weekday === 'Fri') return minute < 17 * 60;
        return true;
    }

    function initSessionClock() {
        const sessions = [
            { id: 'sydney', zone: 'Australia/Sydney', open: 7, close: 16 },
            { id: 'tokyo', zone: 'Asia/Tokyo', open: 9, close: 18 },
            { id: 'london', zone: 'Europe/London', open: 8, close: 17 },
            { id: 'new-york', zone: 'America/New_York', open: 8, close: 17 }
        ];
        const killzones = [
            { id: 'asia', start: 20 * 60, end: 24 * 60 },
            { id: 'london', start: 2 * 60, end: 5 * 60 },
            { id: 'new-york', start: 7 * 60, end: 10 * 60 }
        ];
        const ubtClockFormatter = new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Asia/Ulaanbaatar',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23'
        });

        function update() {
            const now = new Date();
            const ubtTime = ubtClockFormatter.format(now);
            $('ub-clock').textContent = `${ubtTime} UBT`;

            for (const session of sessions) {
                const local = getZonedParts(now, session.zone);
                const offset = getZoneOffsetMinutes(now, session.zone);
                const start = session.open * 60;
                const end = session.close * 60;
                const localMinute = local.hour * 60 + local.minute;
                const isWeekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(local.weekday);
                const isOpen = isWeekday && isWithinWindow(localMinute, start, end);
                const status = $(`session-${session.id}-status`);
                $(`session-${session.id}-ubt`).textContent = formatUbtRange(start, end, offset);
                status.textContent = translate(isOpen ? 'session-open' : 'session-closed');
                status.className = `session-state ${isOpen ? 'is-open' : 'is-closed'}`;
            }

            const newYork = getZonedParts(now, 'America/New_York');
            const newYorkOffset = getZoneOffsetMinutes(now, 'America/New_York');
            const marketOpen = forexMarketIsOpen(newYork);
            for (const zone of killzones) {
                const localMinute = newYork.hour * 60 + newYork.minute;
                const active = marketOpen && isWithinWindow(localMinute, zone.start, zone.end);
                const status = $(`killzone-${zone.id}-status`);
                $(`killzone-${zone.id}-ubt`).textContent = formatUbtRange(zone.start, zone.end, newYorkOffset);
                status.textContent = !marketOpen
                    ? translate('session-break')
                    : translate(active ? 'session-active' : 'session-inactive');
                status.className = `session-state ${!marketOpen ? 'is-weekend' : active ? 'is-active' : 'is-closed'}`;
            }

            const marketStatus = $('forex-market-status');
            marketStatus.textContent = translate(marketOpen ? 'session-forex-open' : 'session-forex-closed');
            marketStatus.className = `session-state ${marketOpen ? 'is-open' : 'is-weekend'}`;
        }

        update();
        window.setInterval(update, 1000);
        return update;
    }

    function initCompoundPlanner() {
        const form = $('compound-form');
        const rates = [2, 3, 4, 5];
        const months = [3, 6, 12];
        const amountFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
        const results = $('compound-results');

        function formatAmount(value, currency) {
            return `${amountFormatter.format(value)} ${currency}`;
        }

        function calculate() {
            results.replaceChildren();
            $('compound-target-profit').textContent = '—';
            $('compound-next-balance').textContent = '—';
            $('compound-period-basis').textContent = '—';

            try {
                const balance = numberFrom('compound-balance', translate('common-balance'));
                const selectedRate = Number($('compound-rate').value);
                const currency = $('compound-currency').value.trim().toUpperCase();
                const frequency = $('compound-frequency').value;

                if (balance <= 0) throw new Error(translate('compound-balance-positive'));
                if (!Number.isFinite(selectedRate)) throw new Error(translate('compound-rate-invalid'));
                if (!/^[A-Z]{3,6}$/.test(currency)) {
                    throw new Error(translate('compound-currency-invalid'));
                }
                if (!rates.includes(selectedRate)) {
                    throw new Error(translate('compound-rate-range'));
                }
                if (!['daily', 'weekly'].includes(frequency)) {
                    throw new Error(translate('compound-frequency-invalid'));
                }

                const periodsPerMonth = frequency === 'daily' ? 21 : 52 / 12;
                const periodName = translate(frequency === 'daily' ? 'compound-period-daily' : 'compound-period-weekly');
                const periodBasis = translate(frequency === 'daily' ? 'compound-basis-daily' : 'compound-basis-weekly');
                const targetProfit = balance * selectedRate / 100;
                const nextBalance = balance + targetProfit;
                if (!Number.isFinite(targetProfit) || !Number.isFinite(nextBalance)) {
                    throw new Error(translate('compound-amount-overflow'));
                }

                $('compound-period-label').textContent = translate('compound-period-label').replace('{period}', periodName);
                $('compound-target-profit').textContent = formatAmount(targetProfit, currency);
                $('compound-next-balance').textContent = formatAmount(nextBalance, currency);
                $('compound-period-basis').textContent = periodBasis;

                for (const rate of rates) {
                    const row = document.createElement('tr');
                    if (rate === selectedRate) row.className = 'is-selected';

                    const rateCell = document.createElement('th');
                    rateCell.scope = 'row';
                    rateCell.textContent = `${rate}% · ${periodName}`;
                    row.append(rateCell);

                    for (const month of months) {
                        const periods = month * periodsPerMonth;
                        const projectedBalance = balance * Math.pow(1 + rate / 100, periods);
                        const totalProfit = projectedBalance - balance;
                        if (!Number.isFinite(projectedBalance) || !Number.isFinite(totalProfit)) {
                            throw new Error(translate('compound-projection-overflow'));
                        }

                        const cell = document.createElement('td');
                        cell.textContent = formatAmount(projectedBalance, currency);
                        const profit = document.createElement('small');
                        profit.textContent = `+${formatAmount(totalProfit, currency)} ${translate('compound-profit-suffix')}`;
                        cell.append(profit);
                        row.append(cell);
                    }

                    results.append(row);
                }

                setStatus('compound-status', translate('compound-status-success'), 'success');
            } catch (error) {
                results.replaceChildren();
                setStatus('compound-status', error.message, 'error');
            }
        }

        form.addEventListener('input', calculate);
        form.addEventListener('change', calculate);
        form.addEventListener('submit', event => {
            event.preventDefault();
            calculate();
        });
        form.addEventListener('reset', () => window.setTimeout(calculate, 0));
        calculate();
        return calculate;
    }

    const calculator = document.body.dataset.calculator;
    const metadata = {
        'position-size': {
            mn: {
                title: 'Position Size ба Lot Calculator | XAUUSD, USDT Futures | MGL Signal',
                description: 'XAUUSD лот болон USDT Futures-ийн position size тооцоолуураар дансны эрсдэл, stop-loss зай, боломжит хэмжээ, арилжааны margin-аа тооцоолоорой.'
            },
            en: {
                title: 'Position Size & Lot Calculator | XAUUSD, USDT Futures | MGL Signal',
                description: 'Calculate XAUUSD lot size or USDT Futures quantity from account risk, stop-loss distance, and entry price.'
            }
        },
        liquidation: {
            mn: {
                title: 'Futures-ийн liquidation үнийн тооцоолуур | MGL Signal',
                description: 'USDT Futures ликвидацийн үнэ тооцоолуурт entry, чиглэл, leverage, maintenance margin болон нэмэлт collateral оруулж ойролцоо түвшнээ гаргаарай.'
            },
            en: {
                title: 'Futures Liquidation Price Calculator | MGL Signal',
                description: 'Estimate an isolated USDT Futures liquidation level using entry, position size, leverage, maintenance margin, and added collateral.'
            }
        },
        sessions: {
            mn: {
                title: 'Арилжааны Session ба Killzone цаг | Улаанбаатар | MGL Signal',
                description: 'Forex-ийн Сидней, Токио, Лондон, Нью-Йоркийн session болон ICT killzone цагийг Улаанбаатарын цагаар DST-тэй уялдуулан шууд хараарай.'
            },
            en: {
                title: 'Trading Sessions & Killzones | Ulaanbaatar Time | MGL Signal',
                description: 'View Sydney, Tokyo, London, and New York trading sessions plus ICT killzone windows in Ulaanbaatar time, adjusted for daylight saving time.'
            }
        },
        'compound-growth': {
            mn: {
                title: 'Нийлмэл өсөлтийн төлөвлөгч | Өдрийн ашиг, дансны өсөлт | MGL Signal',
                description: 'Өдөр тутмын эсвэл долоо хоногийн 2–5% нийлмэл өсөлтөөр дансны үлдэгдэл, ашгийн зорилгыг 3, 6, 12 сарын хугацаанд тооцоолоорой.'
            },
            en: {
                title: 'Compound Growth Planner | Daily Target & Balance Scenarios | MGL Signal',
                description: 'Compare hypothetical daily or weekly 2–5% compound growth scenarios and projected balances over 3, 6, and 12 months.'
            }
        }
    };

    function updatePageMetadata(language) {
        const page = metadata[calculator];
        if (!page) return;
        const pageMetadata = page[language];
        document.title = pageMetadata.title;
        document.documentElement.lang = language;
        const tags = [
            'meta[name="description"]',
            'meta[property="og:description"]',
            'meta[name="twitter:description"]'
        ];
        tags.forEach(selector => {
            const element = document.querySelector(selector);
            if (element) element.content = pageMetadata.description;
        });
        ['meta[property="og:title"]', 'meta[name="twitter:title"]'].forEach(selector => {
            const element = document.querySelector(selector);
            if (element) element.content = pageMetadata.title;
        });
    }

    let refreshCalculator = () => {};
    if (calculator === 'position-size') refreshCalculator = initPositionCalculator();
    if (calculator === 'liquidation') refreshCalculator = initLiquidationCalculator();
    if (calculator === 'sessions') refreshCalculator = initSessionClock();
    if (calculator === 'compound-growth') refreshCalculator = initCompoundPlanner();

    const originalChangeLang = window.changeLang;
    window.changeLang = function(language) {
        const selectedLanguage = language === 'en' ? 'en' : 'mn';
        if (typeof originalChangeLang === 'function') originalChangeLang(selectedLanguage);
        document.querySelectorAll('[data-i18n-aria-label]').forEach(element => {
            const key = element.getAttribute('data-i18n-aria-label');
            if (uiTranslations[selectedLanguage][key]) {
                element.setAttribute('aria-label', uiTranslations[selectedLanguage][key]);
            }
        });
        updatePageMetadata(selectedLanguage);
        refreshCalculator();
    };

    window.changeLang(localStorage.getItem('lang') === 'en' ? 'en' : 'mn');
})();
