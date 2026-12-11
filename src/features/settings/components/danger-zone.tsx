'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { deleteAccount } from '../actions';

export function DangerZone() {
  const router = useRouter();
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!confirm('Terminate your active session and clear demo account data?')) {
      return;
    }

    setIsDeleting(true);
    try {
      const result = await deleteAccount();
      if (result.ok) {
        toast.success(result.message ?? 'Session terminated.');
        router.push('/');
        router.refresh();
      } else {
        toast.error(result.error.message);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="text-destructive">Danger Zone</CardTitle>
        <CardDescription>
          Permanently terminate your account session and clear persisted session state.
        </CardDescription>
      </CardHeader>
      <CardFooter className="bg-destructive/5 border-t border-destructive/20 px-6 py-4">
        <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
          {isDeleting ? 'Terminating...' : 'Delete Account'}
        </Button>
      </CardFooter>
    </Card>
  );
}
