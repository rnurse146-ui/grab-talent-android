import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Download, Copy, Users, Loader2, Mail } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { buildChristmasEmailHtml, buildEml, EMAIL_SUBJECT } from '@/lib/christmasEmail';

export default function EmailToOutlook({ user }) {
  const [loadingEmails, setLoadingEmails] = useState(false);

  if (user?.role !== 'admin') return null;

  const downloadEml = () => {
    const blob = new Blob([buildEml({ from: user.email })], { type: 'message/rfc822' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Grab-Talent-Christmas.eml';
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Email downloaded', description: 'Open the file in Outlook, add your recipients and send.' });
  };

  const copyHtml = async () => {
    await navigator.clipboard.writeText(buildChristmasEmailHtml());
    toast({ title: 'Email copied', description: 'Paste it into a new Outlook email.' });
  };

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
        Download the message, open it in Outlook, put your registered users in BCC and send. Subject: {EMAIL_SUBJECT}.
      </p>

      <div className="rounded-xl overflow-hidden border border-zinc-800 mb-4 bg-white">
        <iframe
          title="Christmas email preview"
          srcDoc={buildChristmasEmailHtml()}
          className="w-full h-72 border-0"
        />
      </div>

      <div className="space-y-3">
        <Button onClick={downloadEml} className="w-full bg-white text-black hover:bg-zinc-100">
          <Download className="w-4 h-4 mr-2" />Download for Outlook
        </Button>
        <Button onClick={copyEmails} disabled={loadingEmails} variant="outline" className="w-full border-zinc-700 text-white hover:bg-zinc-800">
          {loadingEmails ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Collecting addresses...</> : <><Users className="w-4 h-4 mr-2" />Copy all registered emails</>}
        </Button>
        <Button onClick={copyHtml} variant="ghost" className="w-full text-zinc-300 hover:bg-zinc-800">
          <Copy className="w-4 h-4 mr-2" />Copy the email instead
        </Button>
      </div>
    </div>
  );
}