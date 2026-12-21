'use strict';
function dabEscapeHtml(
  value
) {

  return String(
    value === null ||
    value === undefined
      ? ""
      : value
  )
    .replace(
      /&/g,
      "&amp;"
    )
    .replace(
      /</g,
      "&lt;"
    )
    .replace(
      />/g,
      "&gt;"
    )
    .replace(
      /"/g,
      "&quot;"
    )
    .replace(
      /'/g,
      "&#39;"
    );

}




function dabBuildDesignedHtmlEmail(
  subject,
  plainBody
) {

  // User-provided Drive file:
  // https://drive.google.com/file/d/1FhjtSol8Q0Kzm06CSKf_cemunaw2cVuR/view?usp=sharing
  //
  // Gmail cannot reliably render the /view page as an <img>.
  // Use Google's thumbnail image endpoint for the same Drive file.
  var logoUrl =
    "https://drive.google.com/thumbnail?id=1FhjtSol8Q0Kzm06CSKf_cemunaw2cVuR&sz=w1000";


  var cleanSubject =
    dabEscapeHtml(
      subject
    );


  var normalizedBody =
    String(
      plainBody || ""
    )
      .replace(
        /\r\n/g,
        "\n"
      )
      .replace(
        /\r/g,
        "\n"
      );


  var blocks =
    normalizedBody.split(
      /\n{2,}/
    );


  var bodyHtml =
    "";


  var footerRegards =
    "";

  var footerBrand =
    "";


  for (
    var i = 0;
    i < blocks.length;
    i++
  ) {

    var block =
      String(
        blocks[i] || ""
      )
        .trim();


    if (
      !block
    ) {
      continue;
    }


    var lines =
      block.split(
        "\n"
      );


    var firstLine =
      String(
        lines[0] || ""
      )
        .trim();


    // Keep the existing closing wording, only move it into the styled footer.
    if (
      /^Regards,$/i.test(
        firstLine
      ) &&
      lines.length >= 2
    ) {

      footerRegards =
        dabEscapeHtml(
          firstLine
        );


      footerBrand =
        dabEscapeHtml(
          lines
            .slice(
              1
            )
            .join(
              "\n"
            )
            .trim()
        );


      continue;

    }


    var escapedBlock =
      dabEscapeHtml(
        block
      )
        .replace(
          /\n/g,
          "<br>"
        );


    if (
      i === 0 &&
      /^Dear\b/i.test(
        firstLine
      )
    ) {

      bodyHtml +=
        '<div class="partner-name">' +
        escapedBlock +
        "</div>";


      continue;

    }


    if (
      /^(Project Details|Assigned Team|Project & Client Details|Assigned Developer)$/i.test(
        block
      )
    ) {

      bodyHtml +=
        '<div class="session-info">' +
        escapedBlock +
        "</div>";


      continue;

    }


    if (
      /^(Please\b|You are requested\b|We request\b|Developer se request\b)/i.test(
        firstLine
      )
    ) {

      bodyHtml +=
        '<div class="warning-box">' +
        escapedBlock +
        "</div>";


      continue;

    }


    bodyHtml +=
      '<div class="standard-text">' +
      escapedBlock +
      "</div>";

  }


  var footerHtml =
    "";


  if (
    footerRegards ||
    footerBrand
  ) {

    footerHtml +=
      '<div class="footer-note">' +
      (
        footerRegards ||
        ""
      ) +
      "</div>";


    footerHtml +=
      '<div class="footer-bg">' +
      '<div class="footer-brand">' +
      (
        footerBrand ||
        ""
      ) +
      "</div>" +
      "</div>";

  }


  return (
    '<!DOCTYPE html>' +
    '<html>' +
    '<head>' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<style>' +

    'body{' +
      "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;" +
      "background-color:#ffffff;" +
      "margin:0;" +
      "padding:0;" +
    '}' +

    '.email-wrapper{' +
      "max-width:500px;" +
      "margin:0 auto;" +
      "background:#ffffff;" +
      "overflow:hidden;" +
      "border:1px solid #fce4ec;" +
    '}' +

    '.logo-container{' +
      "text-align:center;" +
      "padding:20px;" +
      "background-color:#ffffff;" +
      "border-bottom:2px solid #fce4ec;" +
    '}' +

    '.logo-container img{' +
      "width:120px !important;" +
      "height:auto !important;" +
      "display:inline-block;" +
      "border:4px solid #fce4ec;" +
      "border-radius:8px;" +
    '}' +

    '.blue-banner{' +
      "background-color:#003399;" +
      "color:#ffffff;" +
      "text-align:center;" +
      "padding:10px;" +
      "font-weight:800;" +
      "font-size:14px;" +
      "text-transform:uppercase;" +
    '}' +

    '.main-body{' +
      "padding:15px 20px;" +
      "color:#000000;" +
      "line-height:1.5;" +
    '}' +

    '.partner-name{' +
      "font-size:16px;" +
      "color:#000000;" +
      "font-weight:800;" +
      "margin-bottom:12px;" +
      "display:block;" +
    '}' +

    '.standard-text{' +
      "font-size:14px;" +
      "color:#000000;" +
      "margin-bottom:12px;" +
    '}' +

    '.session-info{' +
      "background-color:#003399;" +
      "color:#ffffff;" +
      "padding:10px;" +
      "border-radius:4px;" +
      "font-weight:700;" +
      "font-size:13px;" +
      "text-align:center;" +
      "margin:12px 0;" +
    '}' +

    '.warning-box{' +
      "background:#f9f9f9;" +
      "border-left:4px solid #003399;" +
      "padding:12px;" +
      "margin:15px 0;" +
      "border-radius:2px;" +
      "color:#000000;" +
      "font-weight:700;" +
      "font-size:14px;" +
    '}' +

    '.footer-note{' +
      "font-size:13px;" +
      "color:#000000;" +
      "font-weight:700;" +
      "text-align:center;" +
      "padding:0 20px 12px 20px;" +
      "line-height:1.4;" +
    '}' +

    '.footer-bg{' +
      "background:#003399;" +
      "padding:12px;" +
      "text-align:center;" +
      "color:#ffffff;" +
    '}' +

    '.footer-brand{' +
      "color:#ffffff;" +
      "font-weight:800;" +
      "font-size:18px;" +
      "text-transform:uppercase;" +
      "letter-spacing:2px;" +
    '}' +

    '</style>' +
    '</head>' +
    '<body>' +
      '<div class="email-wrapper">' +
        '<div class="logo-container">' +
          '<img src="' +
          dabEscapeHtml(
            logoUrl
          ) +
          '" alt="Logo">' +
        '</div>' +

        '<div class="blue-banner">' +
        cleanSubject +
        '</div>' +

        '<div class="main-body">' +
        bodyHtml +
        '</div>' +

        footerHtml +
      '</div>' +
    '</body>' +
    '</html>'
  );

}





function dabBuildRmGreeting(
  rmName
) {

  var cleanName =
    String(
      rmName || ""
    )
      .trim();


  if (
    !cleanName
  ) {

    return "Dear RM,";

  }


  if (
    /^RM\b/i.test(
      cleanName
    )
  ) {

    return (
      "Dear " +
      cleanName +
      ","
    );

  }


  return (
    "Dear RM " +
    cleanName +
    ","
  );

}



const safe = v => String(v ?? '').replace(/[\r\n]+/g,' ').trim() || '-';
const label = r => ({PRIMARY_DEV:'Primary Developer',MAJOR_DEV:'Major Developer',RM:'Relationship Manager (RM)'})[r];
function buildAssignmentEmail(payload, kind) {
  if(!['CUSTOMER','MANAGER','PRIMARY_DEV','MAJOR_DEV','RM'].includes(kind))throw Error('Unknown recipient kind');
  const customer=payload.customer, team=payload.team||[];
  const changed=label(payload.assigned_role);
  if(!changed || payload.assigned_role==='RM')throw Error('Only Primary or Major assignment allowed');
  const member=team.find(t=>t.role===kind);
  const business=safe(customer.business), client=safe(customer.name);
  const details=['Client Name: '+client,'Business Name: '+business];
  if(!['CUSTOMER','MANAGER'].includes(kind))details.push('Client Contact Number: '+safe(customer.contact));
  const assigned=team.flatMap(t=>[label(t.role)+': '+safe(t.name),label(t.role)+' Contact Number: '+safe(t.contact)]).join('\n\n');
  const closing='Regards,\nTeam Digital ADBIRD';
  let subject, blocks;
  if(kind==='CUSTOMER'||kind==='MANAGER'){
    subject='Your Project Team Has Been Assigned - '+business;
    blocks=['Dear Sir/Ma’am,','We are pleased to inform you that your project team has been updated for '+business+'. A '+changed+' has been assigned to your project.',
      'Project Details',details.join('\n'),'Assigned Team',assigned,
      'Your assigned Developer will handle all development-related requirements and coordinate with you throughout the project.',
      'Your Relationship Manager (RM) will be your primary point of contact for project coordination, updates, and any assistance you may require during the process.',
      'We request you to coordinate with the respective team members for a smooth and efficient workflow.',
      'We look forward to delivering a smooth and successful experience for your business.',closing];
  }else if(kind==='RM'){
    if(!member)throw Error('Missing RM assignment');
    subject='Developer Assigned for Your Project - '+client;
    blocks=[dabBuildRmGreeting(safe(member.name)), 'This is to inform you that a '+changed+' has been assigned to your project for '+business+'.',
      'Project & Client Details',details.join('\n'),'Assigned Team',assigned,
      'RM se request hai ki CRM Workspace mein project details check karein.',
      'Please coordinate with the assigned developer and ensure that the project work is progressing smoothly.',
      'You are requested to stay updated with the client and developer regarding the project status and provide necessary support whenever required.',
      'Please ensure that the project progress is monitored regularly and all necessary updates are maintained in the respective CRM.',closing];
  }else{
    if(!member)throw Error('Missing developer assignment');
    const newlyAssigned=kind===payload.assigned_role;
    subject=newlyAssigned?'New Project Assigned - '+client:'Project Team Updated - '+client;
    blocks=['Dear '+safe(member.name)+',',newlyAssigned?'This is to inform you that a new project has been assigned to you. Please find the project and contact details below:':
       'This is to inform you that your project team has been updated. A '+changed+' has been assigned to the project.',
      'Project Details',details.join('\n'),'Assigned Team',assigned,
      'Developer se request hai ki apne CRM Workspace mein project details check karein.',
      'You are requested to coordinate directly with the client regarding the project work and ensure smooth communication throughout the project.',
      'Please keep all Work Progress / approval dropdown updates in your assigned CRM updated regularly based on the latest discussion and progress with the client.',
      'Please ensure that all updates are timely and accurate so that the project status remains up to date.',
      'For any clarification or support, you may coordinate with the assigned RM.',closing];
  }
  const body=blocks.join('\n\n');
  return {subject,body,htmlBody:dabBuildDesignedHtmlEmail(subject,body)};
}
module.exports={buildAssignmentEmail,dabBuildDesignedHtmlEmail};
