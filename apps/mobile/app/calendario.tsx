import { Redirect } from 'expo-router'

/** O calendário virou o Meu Mundo (agenda única). Links antigos continuam funcionando. */
export default function CalendarioScreen()
{
  return <Redirect href="/(tabs)/kanban?hub=mundo" />
}
