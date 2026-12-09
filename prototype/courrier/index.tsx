import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import Courrier from './Courrier'
export { extraitsGmail, envoyerGmailZvi } from './lecture-zvi'

export function mountCourrier(element: HTMLElement, props: React.ComponentProps<typeof Courrier>) {
  const root = createRoot(element)
  flushSync(() => root.render(<Courrier {...props} />))
  return () => root.unmount()
}
