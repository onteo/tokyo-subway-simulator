/** When to ask a returning player for a store rating. No platform code here, so it can be tested. */
export type RatingState={rides:number;asked:number}
export const fresh=():RatingState=>({rides:0,asked:0})
/** Rides finished before the first ask. */
export const ridesBefore=3
/** Days between asks. */
export const gapDays=7

/** Ask after a few rides, then at most once a week. The store decides whether its sheet really appears. */
export const shouldAskRating=(state:RatingState,now:number)=>state.rides>=ridesBefore&&now-state.asked>=gapDays*86400000
