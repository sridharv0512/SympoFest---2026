import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import type { RegistrationRecord, SymposiumConfig } from '../src/types/symposium.ts';

const COLORS = {
  navyPrimary: '#0B1F3A',
  navySecondary: '#142D4E',
  amberPrimary: '#F5A623',
  amberLight: '#FFC857',
  bgCanvas: '#F5F7FA',
  textPrimary: '#1E293B',
  textMuted: '#475569',
  border: '#CBD5E1',
  white: '#FFFFFF',
};

export async function generateQrDataUrl(registrationCode: string): Promise<string> {
  return QRCode.toDataURL(registrationCode, {
    width: 240,
    margin: 1,
    color: {
      dark: COLORS.navyPrimary,
      light: COLORS.white,
    },
  });
}

export async function generateRegistrationPassPdf(
  registration: RegistrationRecord,
  config: SymposiumConfig,
): Promise<Buffer> {
  const qrBuffer = await QRCode.toBuffer(registration.registrationCode, {
    type: 'png',
    width: 260,
    margin: 1,
    color: {
      dark: COLORS.navyPrimary,
      light: COLORS.white,
    },
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      info: {
        Title: `SympoFest Registration Pass - ${registration.registrationCode}`,
        Author: config.collegeName,
        Subject: `${config.symposiumName} Official Registration Confirmation`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageWidth = doc.page.width; // 595.28
    const pageHeight = doc.page.height; // 841.89
    const marginX = 42;
    const contentWidth = pageWidth - marginX * 2;

    // Page subtle background
    doc.rect(0, 0, pageWidth, pageHeight).fill(COLORS.bgCanvas);

    // Top Navy Header Band
    doc.rect(0, 0, pageWidth, 134).fill(COLORS.navyPrimary);
    doc.rect(0, 128, pageWidth, 6).fill(COLORS.amberPrimary);

    // Header Branding
    doc
      .fillColor(COLORS.amberLight)
      .font('Helvetica-Bold')
      .fontSize(10)
      .text(config.collegeName.toUpperCase(), marginX, 30, {
        characterSpacing: 1.4,
      });

    doc
      .fillColor(COLORS.white)
      .font('Helvetica-Bold')
      .fontSize(26)
      .text(config.symposiumName, marginX, 48);

    doc
      .fillColor('#CBD5E1')
      .font('Helvetica')
      .fontSize(10.5)
      .text(
        `Official Registration Confirmation Pass  ·  ${config.location}`,
        marginX,
        82,
      );

    // Status Tag on Top Right
    const statusText = registration.status.replace('_', ' ');
    doc
      .roundedRect(pageWidth - marginX - 114, 34, 114, 26, 4)
      .fill(COLORS.navySecondary);
    doc
      .fillColor(COLORS.amberLight)
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .text(statusText, pageWidth - marginX - 114, 42, {
        width: 114,
        align: 'center',
      });

    // Registration ID & QR Verification Banner Card
    const bannerY = 156;
    const bannerHeight = 138;
    doc
      .roundedRect(marginX, bannerY, contentWidth, bannerHeight, 6)
      .fillAndStroke(COLORS.white, COLORS.border);

    // Amber top strip inside banner
    doc.rect(marginX, bannerY, contentWidth, 4).fill(COLORS.amberPrimary);

    doc
      .fillColor(COLORS.textMuted)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('UNIQUE REGISTRATION ID', marginX + 22, bannerY + 22, {
        characterSpacing: 0.9,
      });

    doc
      .fillColor(COLORS.navyPrimary)
      .font('Courier-Bold')
      .fontSize(22)
      .text(registration.registrationCode, marginX + 22, bannerY + 38);

    const formattedRegDate = new Date(
      registration.createdAt.includes('T')
        ? registration.createdAt
        : `${registration.createdAt.replace(' ', 'T')}Z`,
    ).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    doc
      .fillColor(COLORS.textMuted)
      .font('Helvetica')
      .fontSize(9.5)
      .text(`Registration Date: ${formattedRegDate}`, marginX + 22, bannerY + 72)
      .text(`Event Track: ${registration.eventCategory}`, marginX + 22, bannerY + 88)
      .text(`Symposium Venue: ${config.symposiumVenue}`, marginX + 22, bannerY + 104);

    // Embedded QR Code on right side of banner
    const qrBoxSize = 104;
    const qrX = marginX + contentWidth - qrBoxSize - 20;
    const qrY = bannerY + 14;
    doc.image(qrBuffer, qrX, qrY, { width: qrBoxSize, height: qrBoxSize });
    doc
      .fillColor(COLORS.textMuted)
      .font('Helvetica')
      .fontSize(7.5)
      .text('Scan at Check-In Desk', qrX - 6, qrY + qrBoxSize + 3, {
        width: qrBoxSize + 12,
        align: 'center',
      });

    // Selected Event Block
    const eventBoxY = bannerY + bannerHeight + 18;
    doc
      .roundedRect(marginX, eventBoxY, contentWidth, 94, 6)
      .fillAndStroke(COLORS.navySecondary, COLORS.navyPrimary);

    doc
      .fillColor(COLORS.amberLight)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text('SELECTED EVENT', marginX + 22, eventBoxY + 16, { characterSpacing: 0.8 });

    doc
      .fillColor(COLORS.white)
      .font('Helvetica-Bold')
      .fontSize(15)
      .text(registration.eventTitle, marginX + 22, eventBoxY + 32, {
        width: contentWidth - 44,
      });

    doc
      .fillColor('#E2E8F0')
      .font('Helvetica')
      .fontSize(9.5)
      .text(
        `Schedule: ${registration.eventDateLabel}  ·  ${registration.eventTimeSlot}`,
        marginX + 22,
        eventBoxY + 56,
        { width: contentWidth - 44 },
      )
      .text(`Venue: ${registration.eventVenue}`, marginX + 22, eventBoxY + 71, {
        width: contentWidth - 44,
      });

    // Participant Information Section
    const infoY = eventBoxY + 112;
    const infoCardHeight = registration.teamMembers.length > 0 ? 156 : 168;
    doc
      .roundedRect(marginX, infoY, contentWidth, infoCardHeight, 6)
      .fillAndStroke(COLORS.white, COLORS.border);

    doc
      .fillColor(COLORS.navyPrimary)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('PARTICIPANT INFORMATION', marginX + 22, infoY + 18, { characterSpacing: 0.6 });

    doc
      .moveTo(marginX + 22, infoY + 36)
      .lineTo(marginX + contentWidth - 22, infoY + 36)
      .strokeColor('#E2E8F0')
      .lineWidth(1)
      .stroke();

    const col1X = marginX + 22;
    const col2X = marginX + contentWidth / 2 + 10;
    const colWidth = contentWidth / 2 - 32;

    const drawField = (label: string, value: string, x: number, y: number) => {
      doc
        .fillColor(COLORS.textMuted)
        .font('Helvetica-Bold')
        .fontSize(8)
        .text(label.toUpperCase(), x, y, { characterSpacing: 0.5 });
      doc
        .fillColor(COLORS.textPrimary)
        .font('Helvetica')
        .fontSize(10.5)
        .text(value || '—', x, y + 12, { width: colWidth, ellipsis: true });
    };

    drawField('Full Name', registration.fullName, col1X, infoY + 48);
    drawField('Email Address', registration.email, col2X, infoY + 48);
    drawField('Mobile Number', registration.mobile, col1X, infoY + 86);
    drawField(
      'Academic Year & Dept',
      `${registration.academicYear} · ${registration.department}`,
      col2X,
      infoY + 86,
    );
    drawField('Institution / College', registration.college, col1X, infoY + 122);
    if (registration.teamName) {
      drawField('Team Name', registration.teamName, col2X, infoY + 122);
    } else {
      drawField(
        'Participation Format',
        registration.isTeamEvent ? 'Team / Individual Track' : 'Individual Entry',
        col2X,
        infoY + 122,
      );
    }

    // Team Members Section (when present)
    let nextSectionY = infoY + infoCardHeight + 16;
    if (registration.teamMembers.length > 0) {
      const teamRowsHeight = 48 + registration.teamMembers.length * 24;
      doc
        .roundedRect(marginX, nextSectionY, contentWidth, teamRowsHeight, 6)
        .fillAndStroke(COLORS.white, COLORS.border);

      doc
        .fillColor(COLORS.navyPrimary)
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text(
          `TEAM ROSTER${registration.teamName ? ` — ${registration.teamName.toUpperCase()}` : ''}`,
          marginX + 22,
          nextSectionY + 15,
          { characterSpacing: 0.5 },
        );

      let rowY = nextSectionY + 38;
      registration.teamMembers.forEach((member, idx) => {
        doc
          .fillColor(COLORS.textPrimary)
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .text(`${idx + 2}. ${member.name}`, marginX + 22, rowY, { width: 170, ellipsis: true });
        doc
          .fillColor(COLORS.textMuted)
          .font('Helvetica')
          .fontSize(9)
          .text(`${member.department} · ${member.year}`, marginX + 195, rowY, {
            width: 145,
            ellipsis: true,
          })
          .text(member.email, marginX + 345, rowY, { width: 145, ellipsis: true });
        rowY += 22;
      });

      nextSectionY += teamRowsHeight + 14;
    }

    // Check-In Note
    if (nextSectionY < pageHeight - 135) {
      doc
        .fillColor(COLORS.textMuted)
        .font('Helvetica')
        .fontSize(8.5)
        .text(
          'Instructions: Present this pass (digital or printed) along with a valid college photo ID card at the Silverton Institute of Technology registration desk 30 minutes prior to event start.',
          marginX,
          nextSectionY + 4,
          { width: contentWidth, lineGap: 3 },
        );
    }

    // Bottom Navy Footer
    const footerHeight = 84;
    const footerY = pageHeight - footerHeight;
    doc.rect(0, footerY, pageWidth, footerHeight).fill(COLORS.navyPrimary);
    doc.rect(0, footerY, pageWidth, 3).fill(COLORS.amberPrimary);

    doc
      .fillColor(COLORS.white)
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(config.collegeName, marginX, footerY + 18);

    doc
      .fillColor('#CBD5E1')
      .font('Helvetica')
      .fontSize(9)
      .text(config.location, marginX, footerY + 34)
      .text(
        `Email: ${config.email}   |   Phone: ${config.phone}   |   Website: ${config.website}`,
        marginX,
        footerY + 50,
      );

    doc.end();
  });
}
