import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';

const SEO = ({
  title,
  description,
  keywords,
  canonicalUrl,
  ogTitle,
  ogDescription,
  ogImage = 'https://cortexclash.in/og-image.png',
  ogType = 'website',
  twitterCard = 'summary_large_image',
  schema
}) => {
  const location = useLocation();
  const siteUrl = 'https://cortexclash.in';
  
  // Format clean paths (ensure / gets a trailing slash and subpaths do not)
  const cleanPath = location.pathname === '/' 
    ? '/' 
    : location.pathname.replace(/\/$/, '');
  const currentUrl = canonicalUrl || `${siteUrl}${cleanPath}`;

  const defaultTitle = "Cortex Clash - AI Powered Esports Tournament Platform";
  const displayTitle = title ? `${title} | Cortex Clash` : defaultTitle;

  return (
    <Helmet>
      {/* Basic HTML Meta Tags */}
      <title>{displayTitle}</title>
      {description && <meta name="description" content={description} />}
      {keywords && <meta name="keywords" content={keywords} />}
      
      {/* Canonical URL */}
      <link rel="canonical" href={currentUrl} />

      {/* Open Graph / Facebook */}
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={ogTitle || title || defaultTitle} />
      {description && <meta property="og:description" content={ogDescription || description} />}
      <meta property="og:url" content={currentUrl} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:site_name" content="Cortex Clash" />

      {/* Twitter Cards */}
      <meta name="twitter:card" content={twitterCard} />
      <meta name="twitter:title" content={ogTitle || title || defaultTitle} />
      {description && <meta name="twitter:description" content={ogDescription || description} />}
      <meta name="twitter:image" content={ogImage} />

      {/* Dynamic JSON-LD Structured Data Schema */}
      {schema && (
        <script type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      )}
    </Helmet>
  );
};

export default SEO;
