// List of Verifiable Credentials with Present action

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, Clock, FileText, ChevronRight } from 'lucide-react';
import type { VerifiableCredential } from '@/types/identity';
import { formatDistanceToNow } from 'date-fns';

interface CredentialListProps {
  credentials: VerifiableCredential[];
  onPresentCredential?: ((vcJwt: string) => void) | undefined;
  isLoading?: boolean | undefined;
  selectedVcJwt?: string | null | undefined;
}

export function CredentialList({
  credentials,
  onPresentCredential,
  isLoading = false,
  selectedVcJwt,
}: CredentialListProps) {
  if (credentials.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <div className="w-16 h-16 rounded-full bg-muted/30 flex items-center justify-center mb-4">
          <FileText className="w-8 h-8 text-muted-foreground" />
        </div>
        <p className="text-sm text-muted-foreground">No credentials yet</p>
        <p className="text-xs text-muted-foreground mt-1">Request a credential to get started</p>
      </div>
    );
  }

  return (
    <section className="min-w-0 space-y-2.5">
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <p className="profile-editor-group-label">Saved credentials</p>
          <p className="mt-1 text-[11px] text-muted-foreground">Verified records attached to your identity.</p>
        </div>
        <Badge variant="outline" className="rounded-full border-primary/20 bg-primary/5 px-2.5 text-[10px] text-primary">{credentials.length}</Badge>
      </div>
      <div className="space-y-2.5">
        {credentials.map((vc, index) => (
          <Card 
            key={index} 
            className={`profile-editor-section min-w-0 shadow-none transition-all ${selectedVcJwt === vc.vcJwt ? 'ring-2 ring-primary' : ''}`}
          >
            <CardContent className="p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="min-w-0 space-y-1.5">
                      <span className="block font-semibold text-sm truncate" title={vc.claims.name || vc.claims.address}>
                        {vc.claims.name || vc.claims.address}
                      </span>
                      <Badge variant="outline" className="rounded-full text-[10px] bg-primary/10 text-primary border-primary/20">
                        {vc.claims.chain}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      {vc.type}
                    </p>
                    <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>
                        Issued {formatDistanceToNow(new Date(vc.issuedAt), { addSuffix: true })}
                      </span>
                    </div>
                  </div>
                </div>

                {onPresentCredential && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onPresentCredential(vc.vcJwt)}
                    disabled={isLoading}
                    className="shrink-0 rounded-xl border-primary/30 text-primary hover:bg-primary/10"
                  >
                    Present
                    <ChevronRight className="w-3 h-3 ml-1" />
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
