/** Espaço livre acima da tab bar e do botão +, mais a área segura. */
export function tabBarScreenPadding(bottomInset: number): number
{
  return 104 + Math.max(bottomInset, 0)
}
