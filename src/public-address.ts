import {Capacitor} from '@capacitor/core'

/** Where the game can be opened by anyone. */
export const publicSite='https://onteo.github.io/tokyo-subway-simulator/'
export const inStoreApp=Capacitor.isNativePlatform()

/** Shared links start here. The store app runs from an address that exists only
 *  on that phone, so its links point to the public site instead. */
export const linkBase=(native=inStoreApp,here?:string)=>native?publicSite:here??location.href
