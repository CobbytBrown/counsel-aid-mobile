// Brand tokens converted from the web app's oklch variables in src/styles.css.
export const palette = {
  light: {
    background: '#f9f6f1',
    foreground: '#0c1422',
    card: '#fdfcf8',
    primary: '#0f1a2f',
    primaryForeground: '#f9f6f1',
    secondary: '#efebe2',
    muted: '#3f4858',
    accent: '#f1e7d2',
    border: '#d2cdc2',
    destructive: '#c8000a',
    gold: '#e2b049',
    goldSoft: '#f2d086',
    goldDeep: '#895700',
    kente: '#33854a',
  },
  dark: {
    background: '#0e1217',
    foreground: '#f4f1ec',
    card: '#171b21',
    primary: '#f2d086',
    primaryForeground: '#0e1217',
    secondary: '#20242a',
    muted: '#b6bbc2',
    accent: '#272c33',
    border: '#3c4047',
    destructive: '#ff6b6b',
    gold: '#e2b049',
    goldSoft: '#f2d086',
    goldDeep: '#f2d086',
    kente: '#5fbf7a',
  },
} as const;

export type Colors = { [K in keyof (typeof palette)['light']]: string };

export const fonts = {
  display: 'Newsreader_500Medium',
  displaySemi: 'Newsreader_600SemiBold',
  sans: 'SchibstedGrotesk_400Regular',
  sansMedium: 'SchibstedGrotesk_500Medium',
  sansSemi: 'SchibstedGrotesk_600SemiBold',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 6, md: 10, lg: 14 } as const;
