import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Download, Users, Loader2, Mail, ExternalLink } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

const EMAIL_FILE = '/grab-talent-christmas.eml';
const PREVIEW_FILE = '/grab-talent-christmas.html';

export default function EmailToOutlook({ user }) {
  const [loadingEmails, setLoadingEmails] = useState(false);

  if (user?.role !== 'admin') return null;

  const copyEmails = async () => {
    setLoadingEmails(true);
    const users = await base44.entities.User.list();
    const addresses = users.map(u => u.email).filter(Boolean).join(', ');
    await navigator.clipboard.writeText(addresses);
    setLoadingEmails(false);
    toast({ title: `Copied ${users.length} addresses`, description: 'Paste them into the BCC field of your email.' });
  };

  return (
    <div className="p-6 bg-zinc-900 rounded-2xl border border-zinc-800">
      <h2 className="font-semibold mb-2 flex items-center gap-2">
        <Mail className="w-4 h-4 text-purple-400" />Christmas email for Outlook
      </h2>
      <p className="text-zinc-400 text-sm mb-4">
        Download the message, open it in Outlook, put your registered users in BCC and send. Subject: Merry Christmas and a big thank you from Grab Talent.
      </p>

      <div className="rounded-xl overflow-hidden border border-zinc-800 mb-4 bg-white">
        <iframe
          title="Christmas email preview"
          src={PREVIEW_FILE}
          className="w-full h-72 border-0"
        />
      </div>

      <div className="space-y-3">
        <Button asChild className="w-full bg-white text-black hover:bg-zinc-100">
          <a href={EMAIL_FILE} download="Grab-Talent-Christmas.eml">
            <Download className="w-4 h-4 mr-2" />Download for Outlook
          </a>
        </Button>
        <Button asChild variant="outline" className="w-full border-zinc-700 text-white hover:bg-zinc-800">
          <a href={PREVIEW_FILE} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="w-4 h-4 mr-2" />Open the email in a new tab
          </a>
        </Button>
        <Button onClick={copyEmails} disabled={loadingEmails} variant="ghost" className="w-full text-zinc-300 hover:bg-zinc-800">
          {loadingEmails ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Collecting addresses...</> : <><Users className="w-4 h-4 mr-2" />Copy all registered emails</>}
        </Button>
      </div>
    </div>
  );
}