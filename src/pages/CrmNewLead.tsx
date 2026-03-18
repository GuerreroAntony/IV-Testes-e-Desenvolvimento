import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useCreateCrmLead, type CrmLeadOrigin, type CrmLeadInterest } from "@/hooks/useCrmLeads";

export default function CrmNewLead() {
  const navigate = useNavigate();
  const createLead = useCreateCrmLead();
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [instagram, setInstagram] = useState("");
  const [origin, setOrigin] = useState<CrmLeadOrigin>("manual");
  const [interest, setInterest] = useState<CrmLeadInterest | "">("");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("");

  const handleCreate = async () => {
    if (!fullName.trim()) return;
    const lead = await createLead.mutateAsync({
      full_name: fullName.trim(),
      company_name: companyName.trim() || null,
      email: email.trim() || null,
      phone_whatsapp: phone.trim() || null,
      instagram_handle: instagram.trim() || null,
      origin,
      interested_in: (interest as CrmLeadInterest) || null,
      estimated_value_brl: parseFloat(estimatedValue) || null,
      notes: notes.trim() || null,
      tags: tags.trim() ? tags.split(",").map(t => t.trim()) : [],
    });
    navigate(`/crm/${lead.id}`);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/crm")}><ArrowLeft className="h-5 w-5" /></Button>
          <h1 className="text-2xl font-bold">Novo Lead</h1>
        </div>
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label>Nome Completo *</Label>
                <Input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="João Silva" />
              </div>
              <div>
                <Label>Empresa</Label>
                <Input value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="Empresa XYZ" />
              </div>
              <div>
                <Label>Email</Label>
                <Input value={email} onChange={e => setEmail(e.target.value)} type="email" />
              </div>
              <div>
                <Label>WhatsApp</Label>
                <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+55 11 99999-9999" />
              </div>
              <div>
                <Label>Instagram</Label>
                <Input value={instagram} onChange={e => setInstagram(e.target.value)} placeholder="@handle" />
              </div>
              <div>
                <Label>Origem</Label>
                <Select value={origin} onValueChange={v => setOrigin(v as CrmLeadOrigin)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manual">Manual</SelectItem>
                    <SelectItem value="inbound">Inbound</SelectItem>
                    <SelectItem value="referral">Indicação</SelectItem>
                    <SelectItem value="waitlist">Waitlist</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Interesse</Label>
                <Select value={interest} onValueChange={v => setInterest(v as CrmLeadInterest)}>
                  <SelectTrigger><SelectValue placeholder="Selecionar..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="influencer_virtual">Influenciador Virtual</SelectItem>
                    <SelectItem value="gemeo_digital">Gêmeo Digital</SelectItem>
                    <SelectItem value="campanha">Campanha</SelectItem>
                    <SelectItem value="b2b_marca">B2B Marca</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Valor Estimado (R$)</Label>
                <Input type="number" value={estimatedValue} onChange={e => setEstimatedValue(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Tags (separadas por vírgula)</Label>
              <Input value={tags} onChange={e => setTags(e.target.value)} placeholder="premium, urgente" />
            </div>
            <div>
              <Label>Notas</Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} />
            </div>
            <Button onClick={handleCreate} disabled={!fullName.trim() || createLead.isPending} className="w-full">
              {createLead.isPending ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Criando...</> : "Criar Lead"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
