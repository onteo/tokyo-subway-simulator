import type { Feed } from './lines.ts'
// @ts-expect-error The shared schedule calculator is an untyped ES module.
import { estimateLine, localSchedule, serviceClock } from '../server/timetable.mjs'

export function estimatedFeed(now=Date.now()):Feed {
  const {day,seconds}=serviceClock(now)
  const timetable=localSchedule(day)
  const result:Feed={now,lines:{},trains:[],estimates:[],feeds:{}}
  for(const line of Object.keys(timetable)){
    result.lines[line]={status:'unknown',text:'',stale:false,source:null,updatedAt:null,trainsAvailable:false}
    result.estimates.push(...estimateLine(line,timetable[line],seconds,now))
  }
  return result
}
