import { Helmet } from "react-helmet-async";

export default function PoliticaDePrivacidade() {
  return (
    <>
      <Helmet>
        <title>Política de Privacidade – InfluencerOS</title>
        <meta name="description" content="Política de Privacidade do InfluencerOS. Saiba como coletamos, usamos, armazenamos e protegemos seus dados pessoais." />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://influencers.app.br/politicadeprivacidade" />
      </Helmet>
      
      <div className="min-h-screen bg-background">
        <div className="max-w-3xl mx-auto px-6 py-12 md:py-16">
          <article className="prose prose-neutral dark:prose-invert max-w-none">
            <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">
              Política de Privacidade – InfluencerOS
            </h1>
            
            <p className="text-muted-foreground mb-8">
              Última atualização: 06/01/2026
            </p>

            <p className="text-foreground leading-relaxed mb-6">
              O InfluencerOS respeita a privacidade de seus usuários e está comprometido com a proteção dos dados pessoais tratados por meio da plataforma.
            </p>

            <p className="text-foreground leading-relaxed mb-8">
              Esta Política de Privacidade descreve como coletamos, usamos, armazenamos e protegemos informações ao utilizar o InfluencerOS, incluindo integrações com serviços de terceiros como Instagram e Facebook, operados pela Meta Platforms.
            </p>

            <section className="mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-4">
                1. Informações coletadas
              </h2>
              <p className="text-foreground leading-relaxed mb-4">
                O InfluencerOS pode coletar e processar as seguintes informações:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-foreground">
                <li>Informações básicas de perfil de contas do Instagram e Facebook conectadas, como nome de usuário, ID da conta e foto de perfil</li>
                <li>Tokens de acesso fornecidos pela Meta para permitir a publicação de conteúdo</li>
                <li>Dados de engajamento das publicações, como curtidas, comentários e alcance</li>
                <li>Informações fornecidas diretamente pelo usuário durante o uso da plataforma</li>
              </ul>
              <p className="text-foreground leading-relaxed mt-4">
                O InfluencerOS não coleta senhas de contas do Instagram ou Facebook.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-4">
                2. Uso das informações
              </h2>
              <p className="text-foreground leading-relaxed mb-4">
                As informações coletadas são utilizadas para:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-foreground">
                <li>Publicar automaticamente conteúdos no Instagram em nome do usuário, mediante autorização explícita</li>
                <li>Gerenciar contas conectadas e ativos digitais</li>
                <li>Analisar desempenho e métricas de conteúdo</li>
                <li>Melhorar a experiência do usuário na plataforma</li>
                <li>Cumprir obrigações legais e regulatórias</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-4">
                3. Integração com a Meta (Facebook e Instagram)
              </h2>
              <p className="text-foreground leading-relaxed mb-4">
                O InfluencerOS utiliza exclusivamente APIs oficiais da Meta Platforms.
              </p>
              <p className="text-foreground leading-relaxed mb-4">
                O acesso às contas ocorre somente após autorização do usuário via autenticação OAuth.<br />
                O usuário pode revogar esse acesso a qualquer momento pelas configurações de sua conta Meta.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-4">
                4. Compartilhamento de dados
              </h2>
              <p className="text-foreground leading-relaxed mb-4">
                O InfluencerOS não vende nem compartilha dados pessoais com terceiros, exceto quando necessário para:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-foreground">
                <li>Funcionamento das integrações com serviços da Meta</li>
                <li>Cumprimento de exigências legais ou ordens judiciais</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-4">
                5. Armazenamento e segurança
              </h2>
              <p className="text-foreground leading-relaxed mb-4">
                Adotamos medidas técnicas e organizacionais adequadas para proteger os dados contra acesso não autorizado, perda ou uso indevido.
              </p>
              <p className="text-foreground leading-relaxed">
                Os dados são armazenados apenas pelo tempo necessário para a finalidade descrita nesta política.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-4">
                6. Direitos do usuário
              </h2>
              <p className="text-foreground leading-relaxed mb-4">
                O usuário pode, a qualquer momento:
              </p>
              <ul className="list-disc pl-6 space-y-2 text-foreground">
                <li>Solicitar acesso aos seus dados</li>
                <li>Solicitar correção ou exclusão de informações</li>
                <li>Revogar permissões concedidas à plataforma</li>
              </ul>
              <p className="text-foreground leading-relaxed mt-4">
                Solicitações podem ser feitas pelo email indicado abaixo.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-4">
                7. Exclusão de dados
              </h2>
              <p className="text-foreground leading-relaxed mb-4">
                O usuário pode solicitar a exclusão completa de seus dados pessoais e informações associadas às contas conectadas entrando em contato pelo email:
              </p>
              <p className="text-foreground font-medium">
                privacidade@influencers.app.br
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-4">
                8. Alterações nesta política
              </h2>
              <p className="text-foreground leading-relaxed mb-4">
                Esta Política de Privacidade pode ser atualizada periodicamente.<br />
                Recomendamos a revisão regular deste documento.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-xl md:text-2xl font-semibold text-foreground mb-4">
                9. Contato
              </h2>
              <p className="text-foreground leading-relaxed mb-4">
                Para dúvidas ou solicitações relacionadas à privacidade e proteção de dados, entre em contato:
              </p>
              <p className="text-foreground font-medium">
                privacidade@influencers.app.br
              </p>
            </section>
          </article>
        </div>
      </div>
    </>
  );
}
