# Deployment guide

This guide covers a single-server deployment on Linux or Windows. The Spring Boot application serves both the
Angular site and the `/api` endpoints on port 8080, so a separate frontend web server is not required. A reverse
proxy provides the public HTTPS endpoint while keeping the application port private.

| Deployment concern | Linux example | Windows equivalent |
|---|---|---|
| Application service | systemd | WinSW service wrapper |
| Private configuration | `/etc/corga/`, mode `600` | `C:\corga\config\`, restricted NTFS permissions |
| Reverse proxy | nginx or Apache HTTP Server | IIS with ARR (recommended); Apache HTTP Server is an alternative |
| Let's Encrypt renewal | Certbot and its systemd timer | win-acme with IIS integration and its scheduled task |
| Service/log control | `systemctl`, `journalctl` | Services console, WinSW logs, Windows Event Viewer |

The proxy examples below are separate for each platform. Keep the application, proxy, and persistent data directories
on the same server unless you have deliberately configured a trusted network between them.

## 1. Prepare the host

Use a supported JDK 21 or newer. Build the application from the repository root:

```sh
cd frontend
npm ci
npm run build
cd ../backend
mvn package
```

The resulting executable JAR is `backend/target/corga-backend-3.0.0-SNAPSHOT.jar`. The Maven build includes the
Angular production files.

### Linux

Create a dedicated service account and persistent data directories. These commands use `/var/lib/corga` for the
database and uploads; adjust paths to your local policy:

```sh
sudo useradd --system --home /var/lib/corga --shell /usr/sbin/nologin corga
sudo install -d -o corga -g corga /opt/corga /var/lib/corga/data /var/lib/corga/files
sudo install -o root -g root backend/target/corga-backend-3.0.0-SNAPSHOT.jar /opt/corga/corga.jar
```

The default HSQLDB database is relative to the application's working directory. Keeping the service working directory
at `/var/lib/corga` puts its database in `/var/lib/corga/data`. The uploaded papers and the published programme
snapshot are stored under the configured `corga.storage.directory`; keep that directory persistent and included in
backups.

### Windows equivalent

Open an elevated PowerShell terminal. Build the JAR with Windows paths:

```powershell
Set-Location frontend
npm ci
npm run build
Set-Location ..\backend
mvn package
Set-Location ..
```

Create a standard local service account, then create the application, configuration, data, and log directories.
Run `New-LocalUser` once and enter a strong service-account password when prompted:

```powershell
$servicePassword = Read-Host 'Password for the corga service account' -AsSecureString
New-LocalUser -Name 'corga-svc' -Password $servicePassword -Description 'Runs the corga application'

$dirs = @(
  'C:\corga\app',
  'C:\corga\config',
  'C:\corga\data',
  'C:\corga\data\files',
  'C:\corga\logs',
  'C:\corga\service'
)
New-Item -ItemType Directory -Force -Path $dirs | Out-Null
Copy-Item '.\backend\target\corga-backend-3.0.0-SNAPSHOT.jar' 'C:\corga\app\corga.jar'
```

Run the app with `C:\corga` as its working directory. The default HSQLDB path then resolves to
`C:\corga\data\corgadb`; set `corga.storage.directory` to `C:/corga/data/files` in the external configuration.
Forward slashes work in this Java path setting and avoid YAML backslash escaping.

## 2. Configure the application

Create the configuration directory:

```sh
sudo install -d -o root -g root /etc/corga
```

Save `/etc/corga/application.yml` with your event settings. Spring Boot merges this external file with the
application defaults:

```yaml
corga:
  conference:
    name: Example Research Conference
    organizing-institution: Example University
    place: Example City
    time: 10-12 September 2027
    deadline-for-paper-submissions: "2027-06-01"
    deadline-for-reviews: "2027-07-01"
    notification-of-acceptance: "2027-07-15"
    registration-fee: 250 EUR
    registration-fee-student: 120 EUR
    payment-methods:
      - Invoice
      - On Site
      - No Payment (Invited Speaker)
    registration-options:
      - Do you need help arranging accommodation?
      - Do you attend the social dinner?
  mail:
    administrator: admin@example.org
    organizer: organizer@example.org
  storage:
    directory: /var/lib/corga/files
  security:
    admin-user: ${CORGA_ADMIN_USER}
    admin-password: ${CORGA_ADMIN_PASSWORD}
    token-secret: ${CORGA_TOKEN_SECRET}
  deployment-url: https://conf.example.org
  cors-allowed-origins:
    - https://conf.example.org

server:
  address: 127.0.0.1

spring:
  mail:
    properties:
      "mail.smtp.starttls.enable": true
      "mail.smtp.starttls.required": true
```

Set `corga.cors-allowed-origins` to the exact public origin (scheme and hostname, without a path). This SMTP example
assumes a submission server on port 587 that supports STARTTLS; use the transport settings required by your
provider. The application reads `CORGA_SMTP_HOST`, `CORGA_SMTP_PORT`, `CORGA_SMTP_USER`, and
`CORGA_SMTP_PASSWORD` for its SMTP connection. Without an SMTP host, mail is only written to the application log.
Protect the configuration because it contains credentials. Create `/etc/corga/corga.env`:

```ini
CORGA_ADMIN_USER=conference-admin
CORGA_ADMIN_PASSWORD=replace-with-a-long-unique-password
CORGA_TOKEN_SECRET=replace-with-a-long-random-secret
CORGA_SMTP_HOST=smtp.example.org
CORGA_SMTP_PORT=587
CORGA_SMTP_USER=replace-with-smtp-user
CORGA_SMTP_PASSWORD=replace-with-smtp-password
```

```sh
sudo chown root:root /etc/corga/corga.env
sudo chmod 600 /etc/corga/corga.env
sudo chown root:corga /etc/corga/application.yml
sudo chmod 640 /etc/corga/application.yml
```

The external `server.address` setting binds the backend only to loopback; the reverse proxy on the same host can still
reach it. Since the service runs as the unprivileged `corga` account, it needs read access to the application
configuration; the environment file remains root-only because systemd reads it before dropping privileges.

### Windows equivalent

Save the same event settings as `C:\corga\config\application.yml`. Change the storage path to
`C:/corga/data/files` and keep `server.address: 127.0.0.1`. In the Windows copy, replace the `${CORGA_ADMIN_USER}`,
`${CORGA_ADMIN_PASSWORD}`, and `${CORGA_TOKEN_SECRET}` placeholders with quoted, deployment-specific values.
Also put the SMTP host, port, username, and password directly under `spring.mail` in this protected file, or provide
them through the service wrapper's environment. For example:

```yaml
spring:
  mail:
    host: smtp.example.org
    port: 587
    username: smtp-user
    password: "replace-with-smtp-password"
```

Keep the STARTTLS properties from the shared configuration example if your provider requires STARTTLS. Without an
SMTP host, mail is only logged.

Restrict the configuration file and data directories to administrators and the service account. For example, in
elevated PowerShell:

```powershell
$serviceAccount = "$env:COMPUTERNAME\corga-svc"
icacls C:\corga\config /inheritance:r
icacls C:\corga\config /grant:r `
  'SYSTEM:(OI)(CI)F' `
  'BUILTIN\Administrators:(OI)(CI)F' `
  "${serviceAccount}:(OI)(CI)RX"
icacls C:\corga\data /grant "${serviceAccount}:(OI)(CI)M" /T
icacls C:\corga\app /grant "${serviceAccount}:(OI)(CI)RX" /T
icacls C:\corga\logs /grant "${serviceAccount}:(OI)(CI)M" /T
icacls C:\corga\service /grant "${serviceAccount}:(OI)(CI)RX" /T
```

Run the application as an unprivileged user with systemd. Save as `/etc/systemd/system/corga.service`:

```ini
[Unit]
Description=corga conference organizer
After=network.target

[Service]
User=corga
Group=corga
WorkingDirectory=/var/lib/corga
EnvironmentFile=/etc/corga/corga.env
Environment=SERVER_FORWARD_HEADERS_STRATEGY=framework
ExecStart=/usr/bin/java -jar /opt/corga/corga.jar --spring.config.additional-location=file:/etc/corga/
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Start it and check the logs:

```sh
sudo systemctl daemon-reload
sudo systemctl enable --now corga
sudo systemctl status corga
sudo journalctl -u corga -f
```

### Windows service equivalent

Use [WinSW](https://github.com/winsw/winsw/releases) to host Java as a Windows service. Download the current
WinSW x64 release, place it in `C:\corga\service`, and rename it `corga-service.exe`. Save the following next to it
as `corga-service.xml`:

```xml
<service>
  <id>corga</id>
  <name>corga</name>
  <description>corga conference organizer</description>
  <executable>%JAVA_HOME%\bin\java.exe</executable>
  <arguments>-jar "C:\corga\app\corga.jar" --spring.config.additional-location=file:/C:/corga/config/</arguments>
  <workingdirectory>C:\corga</workingdirectory>
  <env name="SERVER_FORWARD_HEADERS_STRATEGY" value="framework" />
  <logpath>C:\corga\logs</logpath>
  <log mode="roll" />
  <onfailure action="restart" delay="10 sec" />
</service>
```

Install the service from an elevated PowerShell window:

```powershell
Set-Location C:\corga\service
.\corga-service.exe install
```

Before starting it, open `services.msc`, find **corga**, and set **Log On** to the dedicated `corga-svc` account.
Ensure that account has permission to log on as a service and the directory permissions shown above. Then start
the application and verify its status:

```powershell
Start-Service corga
Get-Service corga
```

WinSW captures the application's console output under `C:\corga\logs`; Windows service and startup errors are also
available in Event Viewer. Protect `corga-service.xml` if you choose to put any secrets in it; prefer the
ACL-restricted external YAML file.

The proxy will connect to `127.0.0.1:8080`. Do not expose port 8080 to the public internet; allow inbound HTTP/HTTPS
to the proxy and restrict administrative access further (for example with a VPN or proxy allowlist) if appropriate.

On Windows, allow inbound TCP ports 80 and 443 in Windows Defender Firewall and leave 8080 unavailable from
external networks. For example, in elevated PowerShell:

```powershell
New-NetFirewallRule -DisplayName 'corga web proxy' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 80,443
```

## 3. nginx reverse proxy

This section is for Linux. For Windows, use IIS with ARR (section 5) or the Windows Apache alternative; nginx's
Windows build is beta and is not included here.

Point the event hostname's DNS records at the server. Install nginx and Certbot's nginx plugin (on Debian/Ubuntu,
typically `nginx`, `certbot`, and `python3-certbot-nginx`). First create an HTTP virtual host so Certbot can validate
the hostname. For example, save as `/etc/nginx/sites-available/corga`:

```nginx
server {
    listen 80;
    server_name conf.example.org;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable the site, test the configuration, and reload nginx:

```sh
sudo ln -s /etc/nginx/sites-available/corga /etc/nginx/sites-enabled/corga
sudo nginx -t
sudo systemctl reload nginx
```

Request a free Let's Encrypt certificate and let Certbot configure HTTPS and the HTTP-to-HTTPS redirect:

```sh
sudo certbot --nginx -d conf.example.org
```

Choose the HTTP-to-HTTPS redirect if Certbot offers it. Certbot will add TLS directives to the virtual host. Ensure
the resulting HTTPS server block still proxies requests to the application. In that block, give the server-sent
event stream its own location **before** the general `/` location:

```nginx
location /api/events {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header Connection "";
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 1h;
}

location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

The `/api/events` settings prevent proxy buffering from delaying live programme updates. Retest and reload after
editing:

```sh
sudo nginx -t
sudo systemctl reload nginx
```

## 4. Apache HTTP Server reverse proxy

Enable the required modules, install Certbot's Apache plugin (on Debian/Ubuntu, typically `certbot` and
`python3-certbot-apache`), and create an initial port-80 virtual host. For example, save as
`/etc/apache2/sites-available/corga.conf`:

```apache
<VirtualHost *:80>
    ServerName conf.example.org
    ProxyPreserveHost On
    ProxyAddHeaders On
    RequestHeader set X-Forwarded-Proto "http"

    ProxyPass /.well-known/acme-challenge/ !
    ProxyPass / http://127.0.0.1:8080/
    ProxyPassReverse / http://127.0.0.1:8080/
</VirtualHost>
```

Enable the modules and site, test the configuration, then reload Apache:

```sh
sudo a2enmod proxy proxy_http headers ssl
sudo a2ensite corga.conf
sudo apachectl configtest
sudo systemctl reload apache2
```

Obtain and install the certificate:

```sh
sudo certbot --apache -d conf.example.org
```

Choose the HTTP-to-HTTPS redirect if Certbot offers it. In the resulting HTTPS virtual host, keep the proxy rules
and set `X-Forwarded-Proto` to `https`. Route the event stream explicitly before the catch-all proxy rule and allow
its long-lived response:

```apache
<VirtualHost *:443>
    ServerName conf.example.org
    ProxyPreserveHost On
    ProxyAddHeaders On
    RequestHeader set X-Forwarded-Proto "https"

    ProxyPass /api/events http://127.0.0.1:8080/api/events timeout=3600
    ProxyPassReverse /api/events http://127.0.0.1:8080/api/events
    ProxyPass / http://127.0.0.1:8080/
    ProxyPassReverse / http://127.0.0.1:8080/

    SSLEngine on
    SSLCertificateFile /etc/letsencrypt/live/conf.example.org/fullchain.pem
    SSLCertificateKeyFile /etc/letsencrypt/live/conf.example.org/privkey.pem
</VirtualHost>
```

Use the certificate paths Certbot reports if they differ. If another proxy, CDN, or load balancer sits in front of
Apache/nginx, make sure it also does not buffer `/api/events`.

### Windows equivalent: Apache HTTP Server

The Apache project documents Windows support but does not publish Windows binaries itself. Install a current
Apache 2.4 binary distribution from a trusted provider (for example, [Apache Lounge](https://www.apachelounge.com/download/))
and review the [official Windows instructions](https://httpd.apache.org/docs/2.4/platform/windows.html). The
examples below assume Apache is installed at `C:\Apache24`; adjust to the actual installation. Apache configuration
file paths use forward slashes.

In `C:\Apache24\conf\httpd.conf`, ensure the proxy, header, rewrite, and SSL modules are loaded and that ports 80
and 443 are listened on:

```apache
LoadModule proxy_module modules/mod_proxy.so
LoadModule proxy_http_module modules/mod_proxy_http.so
LoadModule headers_module modules/mod_headers.so
LoadModule rewrite_module modules/mod_rewrite.so
LoadModule ssl_module modules/mod_ssl.so

Listen 80
Listen 443
```

Do not duplicate `LoadModule` or `Listen` directives already present. Create the challenge directory
`C:\corga\acme\.well-known\acme-challenge`. In the HTTP virtual host, exclude that path from proxying and serve it
from disk so win-acme can complete HTTP-01 validation:

```apache
Alias "/.well-known/acme-challenge/" "C:/corga/acme/.well-known/acme-challenge/"
<Directory "C:/corga/acme/.well-known/acme-challenge/">
    AllowOverride None
    Options None
    Require all granted
</Directory>

<VirtualHost *:80>
    ServerName conf.example.org
    ProxyPreserveHost On
    ProxyAddHeaders On
    RequestHeader set X-Forwarded-Proto "http"

    ProxyPass /.well-known/acme-challenge/ !
    ProxyPass /api/events http://127.0.0.1:8080/api/events timeout=3600
    ProxyPassReverse /api/events http://127.0.0.1:8080/api/events
    ProxyPass / http://127.0.0.1:8080/
    ProxyPassReverse / http://127.0.0.1:8080/
</VirtualHost>
```

Test the configuration and install Apache as a Windows service from elevated PowerShell:

```powershell
Set-Location C:\Apache24\bin
.\httpd.exe -t
.\httpd.exe -k install -n corga-proxy
Start-Service corga-proxy
```

Apache's default service account is LocalSystem. Change **Log On** for `corga-proxy` in `services.msc` to a
dedicated service account, and grant it read/execute access to Apache and the certificate files plus write access
to Apache's logs. The account used by win-acme must be able to write the certificate directory and restart Apache.

Install win-acme and use the same filesystem validation and PEM store described for nginx. Create
`C:\corga\reload-apache.cmd`:

```bat
@echo off
"C:\Apache24\bin\httpd.exe" -k restart -n corga-proxy
```

Then request the certificate from an elevated PowerShell terminal in the win-acme directory:

```powershell
.\wacs.exe --source manual --host conf.example.org --validation filesystem --webroot C:\corga\acme --store pemfiles --pemfilespath C:\corga\certs --installation script --script C:\corga\reload-apache.cmd
```

win-acme creates the renewal scheduled task. Protect `conf.example.org-key.pem` and allow only the Apache service
account to read it. Configure the HTTPS virtual host with the new files, and add an HTTP-to-HTTPS redirect while
excluding the challenge URL:

```apache
<VirtualHost *:80>
    ServerName conf.example.org
    Alias "/.well-known/acme-challenge/" "C:/corga/acme/.well-known/acme-challenge/"
    <Directory "C:/corga/acme/.well-known/acme-challenge/">
        Require all granted
    </Directory>
    ProxyPass /.well-known/acme-challenge/ !
    RewriteEngine On
    RewriteCond %{REQUEST_URI} !^/\.well-known/acme-challenge/
    RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
</VirtualHost>

<VirtualHost *:443>
    ServerName conf.example.org
    ProxyPreserveHost On
    ProxyAddHeaders On
    RequestHeader set X-Forwarded-Proto "https"

    ProxyPass /api/events http://127.0.0.1:8080/api/events timeout=3600
    ProxyPassReverse /api/events http://127.0.0.1:8080/api/events
    ProxyPass / http://127.0.0.1:8080/
    ProxyPassReverse / http://127.0.0.1:8080/

    SSLEngine on
    SSLCertificateFile "C:/corga/certs/conf.example.org-chain.pem"
    SSLCertificateKeyFile "C:/corga/certs/conf.example.org-key.pem"
</VirtualHost>
```

Verify and restart Apache after editing its configuration:

```powershell
Set-Location C:\Apache24\bin
.\httpd.exe -t
.\httpd.exe -k restart -n corga-proxy
```

## 5. IIS reverse proxy on Windows

For a Windows Server deployment, IIS is the native option; it is an optional Windows Server role rather than
something that is always enabled. IIS itself does not include reverse-proxy functionality: install Microsoft's
[URL Rewrite](https://www.iis.net/downloads/microsoft/url-rewrite) and
[Application Request Routing (ARR)](https://www.iis.net/downloads/microsoft/application-request-routing) modules.
See Microsoft's [ARR reverse-proxy walkthrough](https://learn.microsoft.com/en-us/iis/extensions/url-rewrite-module/reverse-proxy-with-url-rewrite-v2-and-application-request-routing).

Install the Web Server role (including the management console) with Server Manager, or from elevated PowerShell on
Windows Server:

```powershell
Install-WindowsFeature Web-Server, Web-Mgmt-Console
```

Install URL Rewrite and ARR, then open IIS Manager. Under the server node, open **Application Request Routing
Cache → Server Proxy Settings**, select **Enable Proxy**, and apply the change. Preserve the original host header
if that option is available. The corga backend is bound to `127.0.0.1:8080`, so ARR should proxy to that loopback
address.

Create a physical site directory and an IIS website with an HTTP binding for `conf.example.org` on port 80. For
example, use IIS Manager to create a site named `corga` with physical path `C:\inetpub\corga` and host name
`conf.example.org`. If the Default Web Site already owns the same port/address binding, change or remove its
conflicting binding. Ensure the IIS Static Content feature is installed so the ACME challenge files can be served.

Create `C:\inetpub\corga\web.config` with the following rules. The first rule leaves win-acme's HTTP-01 challenge
files for IIS to serve; the second redirects other HTTP requests to HTTPS; the last sends HTTPS requests to corga.
The `HTTP_X_FORWARDED_PROTO` server variable must be allowed in URL Rewrite's server-level **Allowed Server
Variables** list before this rule can set it.

```xml
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <urlCompression doDynamicCompression="false" />
    <rewrite>
      <rules>
        <rule name="ACME challenge" stopProcessing="true">
          <match url="^\.well-known/acme-challenge/.*" />
          <action type="None" />
        </rule>
        <rule name="Redirect HTTP to HTTPS" stopProcessing="true">
          <match url="(.*)" />
          <conditions>
            <add input="{HTTPS}" pattern="off" />
          </conditions>
          <action type="Redirect" url="https://{HTTP_HOST}/{R:1}" redirectType="Permanent" />
        </rule>
        <rule name="corga reverse proxy" stopProcessing="true">
          <match url="(.*)" />
          <serverVariables>
            <set name="HTTP_X_FORWARDED_PROTO" value="https" />
          </serverVariables>
          <action type="Rewrite" url="http://127.0.0.1:8080/{R:1}" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

Configure Let's Encrypt with [win-acme](https://www.win-acme.com/manual/getting-started). In the interactive
wizard, choose the full-options flow, enter `conf.example.org`, choose HTTP-01 filesystem validation with
`C:\inetpub\corga` as the webroot, then choose the Windows Certificate Store and IIS installation options and
select the `corga` site. Run win-acme as Administrator. It will install the certificate and create or update the
site's HTTPS binding. Keep port 80 publicly reachable for validation and renewals; the challenge rule above keeps
the challenge URL out of the HTTPS redirect and backend proxy. win-acme creates a scheduled task to renew the
certificate and update the IIS binding.

Check that IIS has both HTTP and HTTPS bindings for the hostname and that the certificate is associated with the
HTTPS binding. ARR forwards the request to Spring Boot over local HTTP; `server.address: 127.0.0.1` and
`SERVER_FORWARD_HEADERS_STRATEGY=framework` in the application configuration support this setup.

The public programme uses server-sent events at `/api/events`. Dynamic compression is disabled in this site's
configuration; also ensure no other IIS/ARR component or upstream proxy buffers the response. Verify that
`https://conf.example.org/api/events` stays connected and that its heartbeat comments arrive about every 25
seconds. If IIS buffers the stream, adjust the proxy configuration or use the Windows Apache alternative above.

## 6. Verify, renew, and back up

Visit `https://conf.example.org`, open `/admin/login`, and sign in using the configured admin credentials. Confirm
paper submission and registration pages load, then verify SMTP delivery before announcing the site. Check that the
certificate is valid and test automatic renewal:

```sh
sudo certbot renew --dry-run
```

On Windows, win-acme creates and maintains a renewal task in Task Scheduler. With IIS, verify that it runs under
an account that can update the certificate store and IIS binding; with Apache, it must be able to update the PEM
directory and execute the proxy reload script. Test renewal against the ACME staging service before relying on
unattended production renewal; avoid forcing repeated Let's Encrypt production requests because the service
applies rate limits.

Back up the database and all of `/var/lib/corga/files`, including uploaded papers and
`published_programme.json`. For HSQLDB, stop the service before copying its files:

```sh
sudo systemctl stop corga
# Copy /var/lib/corga/data and /var/lib/corga/files to protected backup storage.
sudo systemctl start corga
```

On Windows, stop corga before copying its database and storage directories:

```powershell
Stop-Service corga
# Copy C:\corga\data to protected backup storage.
Start-Service corga
```

For MySQL/MariaDB or MS SQL Server, use the database vendor's backup procedure rather than copying the application's
HSQLDB directory. On either platform, store backups securely because they include participant details and submitted
papers.
