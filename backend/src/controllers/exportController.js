const ExcelJS = require('exceljs');
const { Group, User, Topic, GroupMember } = require('../models');

async function reportGroups(user) {
  if (!user.institution_id) throw Object.assign(new Error('An institution assignment is required.'), { statusCode: 403 });
  const where = { institution_id: user.institution_id };
  if (user.role === 'mentor') where.mentor_id = user.id;
  return Group.findAll({
    where,
    order: [['name', 'ASC'], ['id', 'ASC']],
    include: [
      { model: User, as: 'mentor', attributes: ['name'], required: false, where: { institution_id: user.institution_id } },
      { model: Topic, as: 'topics', attributes: ['id', 'title', 'status'] },
      { model: GroupMember, as: 'members', required: false, where: { status: 'accepted' },
        include: [{ model: User, as: 'student', required: true, where: { institution_id: user.institution_id }, attributes: ['name'] }] },
    ],
  });
}

const exportGroupsPDF = async (req, res, next) => {
  try {
    const groups = await reportGroups(req.user);

    const tableBody = [
      [{ text: 'Group', bold: true }, { text: 'Topic', bold: true }, { text: 'Mentor', bold: true }, { text: 'Status', bold: true }, { text: 'Members', bold: true }],
    ];

    groups.forEach(g => {
      const topic = g.topics.find(item => item.id === g.topic_id);
      tableBody.push([
        g.name,
        topic ? topic.title : 'N/A',
        g.mentor ? g.mentor.name : 'Unassigned',
        g.status,
        g.members ? g.members.map(m => m.student ? m.student.name : '').join(', ') : '',
      ]);
    });

    const docDefinition = {
      content: [
        { text: 'CapstoneX — Group Report', style: 'header' },
        { text: `Generated: ${new Date().toLocaleString()}`, style: 'subheader' },
        { text: '\n' },
        { table: { headerRows: 1, widths: ['*', '*', 'auto', 'auto', '*'], body: tableBody }, layout: 'lightHorizontalLines' },
      ],
      styles: {
        header: { fontSize: 18, bold: true, color: '#D2232A' },
        subheader: { fontSize: 10, color: '#666666' },
      },
      defaultStyle: { fontSize: 9 },
    };

    res.vary('Accept');
    res.set('Cache-Control', 'private, no-store');
    if (req.accepts(['json', 'pdf']) === 'pdf') {
      const PdfPrinter = require('pdfmake');
      const fonts = require('pdfmake/build/vfs_fonts');
      const roboto = filename => Buffer.from(fonts[filename], 'base64');
      const printer = new PdfPrinter({ Roboto: {
        normal: roboto('Roboto-Regular.ttf'), bold: roboto('Roboto-Medium.ttf'),
      } });
      const doc = printer.createPdfKitDocument(docDefinition);
      res.type('application/pdf').attachment('capstonex_groups.pdf');
      doc.on('error', next);
      doc.pipe(res);
      doc.end();
      return;
    }
    res.json({ pdfDefinition: docDefinition, message: 'Use pdfmake on client to render.' });
  } catch (error) { next(error); }
};

const exportGroupsExcel = async (req, res, next) => {
  try {
    const groups = await reportGroups(req.user);

    const data = groups.map(g => {
      const topic = g.topics.find(item => item.id === g.topic_id);
      return {
      'Group Name': g.name,
      'Department': g.department || '',
      'Batch Year': g.batch_year || '',
      'Topic': topic ? topic.title : 'N/A',
      'Topic Status': topic ? topic.status : 'N/A',
      'Mentor': g.mentor ? g.mentor.name : 'Unassigned',
      'Status': g.status,
      'Members': g.members ? g.members.map(m => m.student ? m.student.name : '').join(', ') : '',
      };
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CapstoneX';
    workbook.created = new Date();
    const worksheet = workbook.addWorksheet('Groups');
    worksheet.columns = Object.keys(data[0] || {
      'Group Name': '', Department: '', 'Batch Year': '', Topic: '',
      'Topic Status': '', Mentor: '', Status: '', Members: '',
    }).map(header => ({ header, key: header, width: Math.max(header.length + 2, 16) }));
    worksheet.addRows(data);
    worksheet.getRow(1).font = { bold: true };
    worksheet.views = [{ state: 'frozen', ySplit: 1 }];

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=capstonex_groups.xlsx');
    res.send(buffer);
  } catch (error) { next(error); }
};

module.exports = { exportGroupsPDF, exportGroupsExcel };
