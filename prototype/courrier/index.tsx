import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import Courrier from '../components/ui/shadcn-studio-email-application-01'

export function mountCourrier(element: HTMLElement, props: React.ComponentProps<typeof Courrier>) {
  const root = createRoot(element)
  flushSync(() => root.render(<Courrier {...props} />))
  return () => root.unmount()
}
