/* Shared country-of-origin options for public tools (duty estimator,
   AD/CVD checker). Master list = every origin with an AD/CVD order in
   effect in the census (ad_cvd_cases, customs_v31/v32) plus major import
   origins without orders. Major origins first, remainder alphabetical.
   Names use the duty engine's canonical form (e.g. "Turkey"); the AD/CVD
   engine aliases census spellings ("Türkiye") to the same key. */

export const ORIGIN_OPTIONS = [
  "China", "Vietnam", "Mexico", "Canada", "India", "Germany", "Japan",
  "South Korea", "United Kingdom", "Australia", "Taiwan", "Thailand", "Brazil",
  "Malaysia", "Indonesia", "Italy", "France", "Cambodia", "Bangladesh",
  "Turkey", "Argentina", "Macau",
  "Algeria", "Armenia", "Austria", "Bahrain", "Belarus", "Belgium",
  "Bosnia and Herzegovina", "Bulgaria", "Burma", "Chile", "Colombia",
  "Costa Rica", "Croatia", "Czech Republic", "Dominican Republic", "Ecuador",
  "Egypt", "El Salvador", "Greece", "Guatemala", "Hong Kong", "Iceland",
  "Iran", "Iraq", "Israel", "Jordan", "Kazakhstan", "Kosovo", "Kuwait",
  "Laos", "Latvia", "Libya", "Morocco", "Netherlands", "New Zealand",
  "Nicaragua", "Nigeria", "Norway", "Oman", "Pakistan", "Philippines",
  "Poland", "Portugal", "Qatar", "Romania", "Russia", "Saudi Arabia",
  "Serbia", "Singapore", "Slovenia", "South Africa", "Spain", "Sri Lanka",
  "Sweden", "Switzerland", "Trinidad and Tobago", "Tunisia", "Ukraine",
  "United Arab Emirates", "Venezuela",
];
