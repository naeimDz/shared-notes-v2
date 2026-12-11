'use client';

import React from 'react';
import { useFormStatus } from 'react-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { updateProfile } from '../actions';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending}>
      {pending ? 'Saving...' : 'Save Changes'}
    </Button>
  );
}

export function ProfileForm({
  initialName,
  email,
}: {
  initialName: string;
  email: string;
}) {
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string[]>>({});

  async function clientAction(formData: FormData) {
    setFieldErrors({});
    const result = await updateProfile(formData);
    if (result.ok) {
      toast.success(result.message ?? 'Profile updated.');
    } else {
      if (result.error.fieldErrors) {
        setFieldErrors(result.error.fieldErrors);
      }
      toast.error(result.error.message);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile Information</CardTitle>
        <CardDescription>
          Update your display name and bio. Changes persist in the signed session cookie.
        </CardDescription>
      </CardHeader>
      <form action={clientAction}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Display Name</Label>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              defaultValue={initialName}
              placeholder="Your name"
            />
            {fieldErrors.name?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.name[0]}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              name="email"
              autoComplete="email"
              defaultValue={email}
              readOnly
              className="bg-muted"
            />
            <p className="text-xs text-muted-foreground">
              Email changes require verification and are disabled in the mock adapter.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <textarea
              id="bio"
              name="bio"
              className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              placeholder="Tell us about yourself"
            />
            {fieldErrors.bio?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.bio[0]}</p>
            )}
          </div>
        </CardContent>
        <CardFooter className="border-t border-border px-6 py-4">
          <SubmitButton />
        </CardFooter>
      </form>
    </Card>
  );
}
