import * as WebBrowser from 'expo-web-browser';
import { StyleSheet } from 'react-native';
import MarkdownDisplay from 'react-native-markdown-display';

import { fonts } from '@/lib/theme';
import { useTheme } from '@/providers/theme-provider';

/** Renders assistant markdown with the brand typography; links open in an in-app browser. */
export function Markdown({ children, color }: { children: string; color?: string }) {
  const { colors } = useTheme();
  const text = color ?? colors.foreground;
  const styles = StyleSheet.create({
    body: { color: text, fontFamily: fonts.sans, fontSize: 16, lineHeight: 25 },
    heading1: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, marginTop: 12, marginBottom: 6, color: text },
    heading2: { fontFamily: fonts.display, fontSize: 21, lineHeight: 27, marginTop: 12, marginBottom: 6, color: text },
    heading3: { fontFamily: fonts.displaySemi, fontSize: 18, lineHeight: 24, marginTop: 10, marginBottom: 4, color: text },
    strong: { fontFamily: fonts.sansSemi },
    link: { color: colors.goldDeep, textDecorationLine: 'underline' },
    blockquote: { backgroundColor: colors.secondary, borderLeftColor: colors.gold, borderLeftWidth: 3, paddingHorizontal: 12, marginVertical: 6 },
    code_inline: { backgroundColor: colors.secondary, color: text, fontFamily: 'monospace', borderRadius: 4 },
    fence: { backgroundColor: colors.secondary, color: text, fontFamily: 'monospace', borderColor: colors.border, borderRadius: 8, padding: 10 },
    code_block: { backgroundColor: colors.secondary, color: text, fontFamily: 'monospace', borderRadius: 8, padding: 10 },
    hr: { backgroundColor: colors.border, marginVertical: 12 },
    table: { borderColor: colors.border },
    tr: { borderColor: colors.border },
    bullet_list_icon: { color: text },
    ordered_list_icon: { color: text },
  });
  return (
    <MarkdownDisplay
      style={styles}
      onLinkPress={(url) => {
        if (/^https:\/\//i.test(url)) void WebBrowser.openBrowserAsync(url);
        return false;
      }}>
      {children}
    </MarkdownDisplay>
  );
}
