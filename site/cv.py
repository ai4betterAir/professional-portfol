"""Rebuild the short public CV from the reviewed profile with ReportLab."""
import json
from pathlib import Path
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.lib.utils import simpleSplit

def section(name):
    return json.loads(Path('src/data', name+'.json').read_text(encoding='utf-8'))

profile = {key:section(key) for key in ('education','skills','memberships','publications')}
profile['experience'] = section('experience')['appointments']
profile['personal'] = {'contact':section('contact'), 'bio':section('home')['bio']}
profile['research'] = section('contact')
pdf = canvas.Canvas('site/assets/Masrur-Ahmed-CV.pdf',pagesize=A4)
pdf.setTitle('Dr Masrur Ahmed | Curriculum vitae')
pdf.setAuthor('Dr Masrur Ahmed')
ink, green, grey = '#101C30', '#06574B', '#455267'
def text(x,y,s,font='Helvetica',size=10.5,color=ink,link=None):
    pdf.setFillColor(HexColor(color))
    pdf.setFont(font,size)
    pdf.drawString(x,y,s)
    if link:
        pdf.linkURL(link,(x,y-2,x+pdf.stringWidth(s,font,size),y+size),relative=0)
def rule(y):
    pdf.setStrokeColor(HexColor('#bdc7c7'))
    pdf.line(46,y,549,y)
def footer(page):
    rule(48)
    text(46,30,'Dr Masrur Ahmed    /    Curriculum vitae',size=9,color=grey)
    text(492,30,'Page %s of 2'%page,size=9,color=grey)
    pdf.showPage()
def heading(y,label):
    text(46,y,label,'Times-Bold',19)
    rule(y-9)
    return y-30
def para(y,s,x=46,size=10.5,color=ink,font='Helvetica',link=None):
    for line in simpleSplit(s,font,size,549-x):
        text(x,y,line,font,size,color,link)
        y-=size+4
    return y

roles = profile['experience']
contact = profile['personal']['contact']
text(46,774,'Dr Masrur Ahmed','Times-Bold',32)
text(46,748,roles[0]['title'],'Helvetica-Bold',14,green)
text(46,729,roles[0]['organization'],size=11,color=grey)
text(46,701,'Sydney, Australia',size=10)
text(146,701,contact['email'],size=10,color=green,link='mailto:'+contact['email'])
text(300,701,'ORCID  '+profile['research']['orcid'],size=10,color=green,link='https://orcid.org/'+profile['research']['orcid'])
text(488,701,'LinkedIn',size=10,color=green,link='https://'+contact['linkedin'])
para(665,profile['personal']['bio'],size=11)
y=heading(596,'Professional appointments')
for r in roles[:5]:
    date=r['period'].replace('/',' ').title()
    if r is roles[4]:date='Nov 2009 – Feb 2019'
    text(46,y,date,'Helvetica-Bold',9.5,green)
    title=r['title'] if r is not roles[4] else 'Lecturer, Senior Lecturer and Assistant Professor'
    y=para(y,title,169,11.5,font='Helvetica-Bold')
    y=para(y,r['organization'],169,10,grey)
    y=para(y-3,r['description'],169,10.5)-15
y=heading(y-7,'Technical skills')
for key,label in [('programming','Programming'),('frameworks','Frameworks'),('tools','Platforms and tools')]:
    text(46,y,label,'Helvetica-Bold',10,green)
    y=para(y,', '.join(profile['skills'][key]),169)-5
print('p1',y)
assert y>48
footer(1)
y=heading(781,'Education')
for r in profile['education']:
    text(46,y,r['period'],'Helvetica-Bold',10,green)
    y=para(y,r['degree'],133,11.5,font='Helvetica-Bold')
    y=para(y,r['institution'],133,10.5,grey)
    if r['thesis']:y=para(y,r['thesis'],133,10,grey,'Helvetica-Oblique')
    y-=10
y=heading(y-12,'Selected publications')
for i in (3,2,0,13,9,6):
    p=profile['publications'][i]
    text(46,y,str(p['year']),'Helvetica-Bold',10,green)
    y=para(y,p['title'],101,10.5,font='Helvetica-Bold')
    y=para(y,p['journal'],101,10,grey,'Helvetica-Oblique')
    y=para(y,'https://doi.org/'+p['doi'],101,9.5,green,link='https://doi.org/'+p['doi'])-10
y=heading(y-6,'Professional memberships')
y=para(y,'   /   '.join(profile['memberships']))
print('p2',y)
assert y>48
footer(2)
pdf.save()
