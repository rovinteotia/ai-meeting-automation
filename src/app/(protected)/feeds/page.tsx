import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Share, Bookmark, Info } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export default function FeedsPage() {
  return (
    <div className="max-w-[1200px] mx-auto p-6 space-y-10 bg-white min-h-screen text-slate-900">
      {/* Header Search Section */}
      <section className="space-y-4">
        <h1 className="text-2xl text-slate-700">Hi Achman, what are you looking for?</h1>
        <div className="flex items-center gap-6">
          <div className="flex w-full max-w-xl items-center bg-white border rounded-md shadow-sm">
            <div className="px-4 py-2 bg-[#d7f12c] text-sm font-medium border-r cursor-pointer rounded-l-md hover:bg-[#c2db26] transition-colors">
              SharePoint ▾
            </div>
            <Input 
              type="text" 
              placeholder="Search news, sites, or events" 
              className="border-0 focus-visible:ring-0 focus-visible:ring-offset-0 shadow-none" 
            />
            <Button variant="ghost" size="icon" className="mr-1 rounded-full">
              <Search className="h-4 w-4 text-slate-400" />
            </Button>
          </div>
          
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span className="font-medium mr-2">Popular searches</span>
            <Badge variant="secondary" className="bg-[#e0f7fa] hover:bg-[#b2ebf2] text-slate-700 rounded-sm cursor-pointer font-normal">holiday calendar</Badge>
            <Badge variant="secondary" className="bg-[#e0f7fa] hover:bg-[#b2ebf2] text-slate-700 rounded-sm cursor-pointer font-normal">celebrate u</Badge>
            <Badge variant="secondary" className="bg-[#e0f7fa] hover:bg-[#b2ebf2] text-slate-700 rounded-sm cursor-pointer font-normal">ai hub</Badge>
            <Badge variant="secondary" className="bg-[#e0f7fa] hover:bg-[#b2ebf2] text-slate-700 rounded-sm cursor-pointer font-normal">uchoose</Badge>
          </div>
        </div>
      </section>

      {/* Announcements Section */}
      <section>
        <div className="bg-[#d7f12c] p-6 flex justify-between items-start">
          <div className="space-y-2">
            <h2 className="text-lg font-medium text-slate-900">Announcements</h2>
            <div className="flex items-center gap-2">
              <p className="font-medium text-slate-900">Do not engage with unsolicited Teams calls or suspicious emails</p>
              <span className="text-sm text-slate-700">• July 1</span>
            </div>
            <p className="text-sm text-slate-800">If you receive an unexpected Teams call from someone you do not know, do not answer it.</p>
          </div>
          <Button variant="outline" className="border-slate-800 text-slate-800 hover:bg-black hover:text-white rounded-none bg-transparent">
            Learn more
          </Button>
        </div>
      </section>

      {/* Featured Section */}
      <section className="space-y-4">
        <h2 className="text-xl font-medium text-slate-800">Featured</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="rounded-none border-slate-200 shadow-sm flex flex-col h-full">
            <div className="h-32 bg-slate-200 relative">
               <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1542744173-8e7e53415bb0?q=80&w=600&auto=format&fit=crop')] bg-cover bg-center"></div>
            </div>
            <CardContent className="p-4 flex-1">
              <h3 className="font-medium text-slate-900 mt-2 mb-4 leading-tight">July ERG events</h3>
              <p className="text-xs text-slate-500 mt-auto">Sequoia Ford</p>
            </CardContent>
            <CardFooter className="p-4 pt-0 flex justify-end gap-3 text-slate-400">
              <Share className="h-4 w-4 cursor-pointer hover:text-slate-700" />
              <Bookmark className="h-4 w-4 cursor-pointer hover:text-slate-700" />
            </CardFooter>
          </Card>

          <Card className="rounded-none border-slate-200 shadow-sm flex flex-col h-full">
            <div className="h-32 bg-teal-900 relative flex items-center justify-center text-white">
              <h3 className="text-xl font-semibold px-4 text-center">What Security Sees</h3>
            </div>
            <CardContent className="p-4 flex-1">
              <h3 className="font-medium text-slate-900 mt-2 mb-4 leading-tight text-sm line-clamp-3">What Security Sees: Sometimes thinking like a cybercriminal starts with "update...</h3>
              <p className="text-xs text-slate-500 mt-auto">Erica Mick</p>
            </CardContent>
            <CardFooter className="p-4 pt-0 flex justify-end gap-3 text-slate-400">
              <Share className="h-4 w-4 cursor-pointer hover:text-slate-700" />
              <Bookmark className="h-4 w-4 cursor-pointer hover:text-slate-700" />
            </CardFooter>
          </Card>

          <Card className="rounded-none border-slate-200 shadow-sm flex flex-col h-full">
            <div className="h-32 bg-slate-200 relative">
               <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1585079542156-2755d9c8a094?q=80&w=600&auto=format&fit=crop')] bg-cover bg-center"></div>
            </div>
            <CardContent className="p-4 flex-1">
              <h3 className="font-medium text-slate-900 mt-2 mb-4 leading-tight text-sm line-clamp-3">Do not engage with unsolicited Teams calls or suspicious emails</h3>
              <p className="text-xs text-slate-500 mt-auto">Erica Mick</p>
            </CardContent>
            <CardFooter className="p-4 pt-0 flex justify-end gap-3 text-slate-400">
              <Share className="h-4 w-4 cursor-pointer hover:text-slate-700" />
              <Bookmark className="h-4 w-4 cursor-pointer hover:text-slate-700" />
            </CardFooter>
          </Card>

          <Card className="rounded-none border-slate-200 shadow-sm flex flex-col h-full">
            <div className="h-32 bg-[#e8e4db] relative flex items-center justify-center p-4">
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold text-[#005151]">Welcome to</span>
                <span className="text-3xl font-bold text-[#005151]">UKG</span>
              </div>
            </div>
            <CardContent className="p-4 flex-1">
              <h3 className="font-medium text-slate-900 mt-2 mb-4 leading-tight text-sm line-clamp-3">Welcoming Sean Wdowiak, GVP Go-to-Market Operations</h3>
              <p className="text-xs text-slate-500 mt-auto">Rod Johnson</p>
            </CardContent>
            <CardFooter className="p-4 pt-0 flex justify-end gap-3 text-slate-400">
              <Share className="h-4 w-4 cursor-pointer hover:text-slate-700" />
              <Bookmark className="h-4 w-4 cursor-pointer hover:text-slate-700" />
            </CardFooter>
          </Card>
        </div>
      </section>

      {/* Main Content Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Latest News */}
        <section className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center border-b pb-2">
            <h2 className="text-xl font-medium text-slate-800">Latest news</h2>
            <Button variant="default" className="bg-[#005151] hover:bg-[#003d3d] rounded-none text-white px-6">See all</Button>
          </div>
          
          <div className="space-y-4 mt-6">
            <Card className="rounded-none border-0 shadow-none">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="w-full md:w-64 h-40 bg-slate-100 flex-shrink-0 flex items-center justify-center text-slate-400 border relative overflow-hidden">
                   <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=600&auto=format&fit=crop')] bg-cover bg-center"></div>
                </div>
                <div className="flex-1 flex flex-col">
                  <div className="flex justify-between">
                    <Badge variant="secondary" className="bg-[#f3e5f5] text-[#7b1fa2] hover:bg-[#e1bee7] rounded-sm font-normal">Marketing</Badge>
                    <Bookmark className="h-5 w-5 text-teal-700 cursor-pointer" />
                  </div>
                  <h3 className="text-xl font-medium text-slate-900 mt-3 mb-2">UKG | Nucleus ROI Case Study-UKG Pro at XKIG</h3>
                  <div className="flex gap-2 text-sm text-slate-500 mt-auto">
                    <span>July 2</span>
                    <span>|</span>
                    <span>Shaun Fiedler</span>
                  </div>
                  <div className="flex gap-4 mt-4 text-slate-400">
                    <div className="flex items-center gap-1 cursor-pointer hover:text-slate-600"><span className="text-sm">4</span></div>
                    <div className="flex items-center gap-1 cursor-pointer hover:text-slate-600"><span className="text-sm">1</span></div>
                    <Share className="h-4 w-4 ml-2 cursor-pointer hover:text-slate-600" />
                  </div>
                </div>
              </div>
            </Card>

            <hr className="border-slate-200 my-4" />

            <div className="grid grid-cols-1 gap-6">
              {[
                { category: 'Comms: Employee Communications', title: 'UKG Commons mobile app now available', date: 'July 2', author: 'Tracey Artigue', color: 'bg-[#fff3e0] text-[#e65100]' },
                { category: 'Product & Engineering, Global Security', title: 'What Security Sees: Sometimes thinking like a cybercriminal starts with "update now"', date: 'July 1', author: 'Erica Mick', color: 'bg-[#e3f2fd] text-[#1565c0]' },
                { category: 'People: UKG Adapt', title: 'DisabilityIN July 2026', date: 'July 1', author: 'Tiffany Johnson', color: 'bg-[#e8f5e9] text-[#2e7d32]' }
              ].map((news, i) => (
                <div key={i} className="flex gap-4">
                  <div className="w-32 h-20 bg-slate-100 flex-shrink-0 flex items-center justify-center text-slate-400 border text-xs">Image</div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <Badge variant="secondary" className={`${news.color} hover:opacity-80 rounded-sm font-normal text-xs mb-1`}>{news.category}</Badge>
                      <Bookmark className="h-4 w-4 text-teal-700 cursor-pointer" />
                    </div>
                    <h4 className="font-medium text-slate-900 text-sm">{news.title}</h4>
                    <div className="flex justify-between items-end mt-2">
                      <div className="flex gap-2 text-xs text-slate-500">
                        <span>{news.date}</span>
                        <span>|</span>
                        <span>{news.author}</span>
                      </div>
                      <div className="flex gap-3 text-slate-400">
                        <Share className="h-3 w-3 cursor-pointer hover:text-slate-600" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Requests Overview */}
        <section className="space-y-4">
          <div className="flex justify-between items-center border-b pb-2">
            <h2 className="text-xl font-medium text-slate-800">Requests overview</h2>
            <Button variant="default" className="bg-[#005151] hover:bg-[#003d3d] rounded-none text-white px-6">See all</Button>
          </div>
          
          <Card className="rounded-none border border-slate-200 shadow-sm mt-6">
            <Tabs defaultValue="my-requests" className="w-full">
              <TabsList className="w-full grid grid-cols-2 rounded-none bg-slate-50 p-0 h-12 border-b">
                <TabsTrigger value="my-requests" className="rounded-none data-[state=active]:bg-white data-[state=active]:border-t-2 data-[state=active]:border-t-[#005151] data-[state=active]:shadow-none data-[state=active]:border-b-0 h-full border-b">
                  My requests (3)
                </TabsTrigger>
                <TabsTrigger value="approvals" className="rounded-none data-[state=active]:bg-white data-[state=active]:border-t-2 data-[state=active]:border-t-[#005151] data-[state=active]:shadow-none data-[state=active]:border-b-0 h-full border-b text-slate-500">
                  Approvals
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="my-requests" className="p-0 m-0">
                <div className="relative">
                  <div className="absolute right-4 top-4 text-slate-400 cursor-pointer hover:text-slate-600"><Info className="h-4 w-4" /></div>
                  <div className="flex flex-col">
                    {[
                      { id: 'ESRITM0980884', status: 'Open', title: 'Azure Tenant - Level Access Request', date: 'Feb. 10, 7:18 p.m.' },
                      { id: 'ESRITM0947408', status: 'Open', title: 'Azure Tenant - Level Access Request', date: 'Jan. 22, 3:29 a.m.' },
                      { id: 'ESRITM0945916', status: 'Open', title: 'Azure Tenant - Level Access Request', date: 'Jan. 15, 7:12 a.m.' }
                    ].map((req, i) => (
                      <div key={i} className="p-4 border-b last:border-0 hover:bg-slate-50">
                        <div className="flex items-center gap-2 text-xs mb-1">
                          <span className="font-medium text-slate-900">{req.id}</span>
                          <span className="text-slate-400">|</span>
                          <span className="text-slate-900">{req.status}</span>
                        </div>
                        <h4 className="font-medium text-slate-800 text-sm mb-1">{req.title}</h4>
                        <p className="text-xs text-slate-500">Updated on {req.date}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </Card>
        </section>

      </div>
    </div>
  );
}
