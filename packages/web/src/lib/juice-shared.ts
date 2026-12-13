// Share only the primitives used by the standard library. Keeping this list
// explicit lets the web build tree-shake the rest of the Juice catalog.
import {
  Alert, AppHeader, AppShell, Avatar, Badge, Button,
  Card, Checkbox, EmptyState, IconButton, Input, Kbd, KeyValueList,
  Pagination, Progress, RadioGroup, Select, Separator, Skeleton, Spinner,
  Surface, Switch, Table, Textarea
} from '@tokenroll/juice/primitives';

export const sharedControls = {
  '@tokenroll/juice/components/alert': { Alert },
  '@tokenroll/juice/components/app-header': { AppHeader },
  '@tokenroll/juice/components/app-shell': { AppShell },
  '@tokenroll/juice/components/avatar': { Avatar },
  '@tokenroll/juice/components/badge': { Badge },
  '@tokenroll/juice/components/button': { Button },
  '@tokenroll/juice/components/card': { Card },
  '@tokenroll/juice/components/checkbox': { Checkbox },
  '@tokenroll/juice/components/empty-state': { EmptyState },
  '@tokenroll/juice/components/icon-button': { IconButton },
  '@tokenroll/juice/components/input': { Input },
  '@tokenroll/juice/components/kbd': { Kbd },
  '@tokenroll/juice/components/key-value-list': { KeyValueList },
  '@tokenroll/juice/components/pagination': { Pagination },
  '@tokenroll/juice/components/progress': { Progress },
  '@tokenroll/juice/components/radio-group': { RadioGroup },
  '@tokenroll/juice/components/select': { Select },
  '@tokenroll/juice/components/separator': { Separator },
  '@tokenroll/juice/components/skeleton': { Skeleton },
  '@tokenroll/juice/components/spinner': { Spinner },
  '@tokenroll/juice/components/surface': { Surface },
  '@tokenroll/juice/components/switch': { Switch },
  '@tokenroll/juice/components/table': { Table },
  '@tokenroll/juice/components/textarea': { Textarea },
};
