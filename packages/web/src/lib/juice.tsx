import { Button, type ButtonProps } from '@tokenroll/juice/primitives';

export { Button as JBtn, IconButton as JIconBtn } from '@tokenroll/juice/primitives';

/** Navigation rows, menu entries and hit targets own their layout. Juice owns press,
 * focus and disabled behavior. Keep the existing DOM target for measurement and refs. */
export function JAction({ className, ...props }: ButtonProps & { ref?: React.Ref<HTMLButtonElement> }) {
  return <Button variant="ghost" {...props} className={`jb-action ${className ?? ''}`} />;
}
