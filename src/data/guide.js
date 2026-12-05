export const GUIDE = [
  ['Simple words', 'Iron rod / Rebar: the iron inside concrete.\nSlab: flat concrete floor/roof.\nFooting: concrete base in ground.\nBeam: horizontal concrete support.\nColumn: upright concrete pillar.\nLacing: smaller iron rods that hold the main iron. Lacing gap calculates total number of Irons in Slab.'],
  ['What this app does', 'Estimates rebar for slabs, footings, beams and columns: number of bars, cut lengths, stock bars to buy, weight and cost.'],
  ['Steps', '1. Choose Metric or Imperial.\n2. Set Stock bar length and Lap length.\n3. Choose Slab, Footing, Beam or Column.\n4. For Slab: Tap to select Iron size (default Y12) and Lacing size (default Y12). Type Lacing gap. That gap calculates total Irons.\n5. Tap "Calculate & View Total".'],
  ['Iron vs Lacing - Slab - Ghana', 'Iron: size only, tap to select, default Y12.\nLacing: size + gap, tap to select, default Y12. Use the size on your drawing. That gap calculates total number of Irons.'],
  ['Units - CORRECT CONVERSION', 'Metric: lengths in m, small sizes in mm. Y12 = 12mm.\nImperial: lengths in ft, small in inches. #4 = 1/2 inch.\nCORRECT: 12m = 39.37 ft. 30 ft = 9.14m. Switching units now CONVERTS, it does not reset to a different iron.'],
  ['Cover', 'Concrete between face and steel. Taken off at both ends.'],
  ['Number of bars', 'Distance across (less cover) / Lacing gap, rounded up, plus 1. Example: 3950 / 200 = 19.75 -> 20 + 1 = 21 bars.'],
  ['Stirrups and ties', 'Length = 2(a + b) + 8d, where a,b are the ring width and depth, d is loop bar thickness. For a beam, stirrup w and h are calculated automatically and shown in the Stirrups section.'],
  ['Laps and stock bars', 'Longer bars are split and overlapped. Short pieces packed into stock bars to reduce waste.'],
  ['Projects', 'Keep a separate order for each client or site. Tap the project name under the title to create, open, rename or delete one. Each project keeps its own members and prices.'],
  ['Cutting list', 'On the Total page, tap "Show Cutting List". It shows how to cut each long rod and what is left over. The number before each member (1., 2.) matches the member list. It does not allow for steel lost at each cut.'],
  ['Weight and cost', 'Metric kg/m = d x d / 162. On the Total page tap "Enter Prices & Full Cost". Total = rods + binding wire + labour + transport + other. Binding wire is suggested at about 1% of steel weight; change it if you know better.'],
  ['Important', 'Estimate only, not structural design. Use sizes from engineer drawings. Concrete and formwork are not included.'],
];
// END OF FILE
