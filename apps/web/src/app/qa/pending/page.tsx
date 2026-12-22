import { redirect } from 'next/navigation';

export default function QaPendingRedirectPage() {
  redirect('/qa/audit');
}
